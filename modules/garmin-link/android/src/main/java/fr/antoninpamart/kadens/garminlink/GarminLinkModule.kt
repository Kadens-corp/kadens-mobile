package fr.antoninpamart.kadens.garminlink

import android.content.Context
import android.os.Handler
import android.os.Looper
import android.util.Log
import com.garmin.android.connectiq.ConnectIQ
import com.garmin.android.connectiq.ConnectIQ.ConnectIQListener
import com.garmin.android.connectiq.ConnectIQ.IQConnectType
import com.garmin.android.connectiq.ConnectIQ.IQMessageStatus
import com.garmin.android.connectiq.ConnectIQ.IQSdkErrorStatus
import com.garmin.android.connectiq.IQApp
import com.garmin.android.connectiq.IQDevice
import com.garmin.android.connectiq.IQDevice.IQDeviceStatus
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Le tuyau entre l'écran de séance et l'appli Kadens de la montre Garmin.
 *
 * ## Un tuyau, rien d'autre
 *
 * Ce module ne sait pas ce qu'est une série. Il démarre le SDK Connect IQ,
 * transmet à la montre les messages que le JS lui donne et remonte au JS ceux
 * que la montre envoie. Le protocole (`target`, `validate`, `ack`, les
 * contrôles de `key` et de `seq`) vit dans `src/session/watch.ts`, où il se
 * teste sous Jest. Voir `docs/feature-garmin-link.md`.
 *
 * ## Le téléphone ne parle pas à la montre, Garmin Connect le fait
 *
 * En mode `WIRELESS`, le SDK se lie à l'appli Garmin Connect, qui tient le
 * Bluetooth. D'où l'absence de permission Bluetooth ici, et d'où
 * `GCM_NOT_INSTALLED` quand elle manque. En mode `TETHERED` (développement),
 * il parle au simulateur Connect IQ du Mac par `adb forward tcp:7381 tcp:7381`
 * et ne voit qu'un appareil, « Simulator ».
 *
 * ## Fil d'exécution
 *
 * Les fonctions exposées tournent sur le fil JS. Le SDK enregistre des
 * récepteurs et se lie à un service : tout ce qui le touche passe par le fil
 * principal, où il rappelle aussi ses écouteurs.
 */
class GarminLinkModule : Module() {
  private val main = Handler(Looper.getMainLooper())

  private var sdk: ConnectIQ? = null
  private var app: IQApp? = null
  private var simulator = false

  // Lu depuis le fil JS par `send`, écrit depuis le fil principal.
  @Volatile private var ready = false

  // Les montres appairées, et celles qui sont joignables en ce moment.
  private val devices = mutableListOf<IQDevice>()
  private val connected = mutableSetOf<Long>()

  private val context: Context?
    get() = appContext.reactContext?.applicationContext

  override fun definition() = ModuleDefinition {
    Name("GarminLink")

    Events(EVENT_MESSAGE, EVENT_STATUS)

    /**
     * Démarre le SDK et écoute l'appli `appId` (l'`id` de son `manifest.xml`).
     * Sans effet s'il tourne déjà. Le résultat arrive en événement `status`.
     */
    Function("start") { appId: String, simulator: Boolean ->
      main.post { start(appId, simulator) }
    }

    Function("stop") {
      main.post { stop() }
    }

    /**
     * Envoie un message à chaque montre joignable. Rend `false` quand le SDK
     * n'est pas prêt : le JS renverra la cible au prochain `connected`.
     */
    Function("send") { message: Map<String, Any?> ->
      if (!ready) {
        return@Function false
      }

      val payload = message.mapValues { (_, value) -> integral(value) }
      main.post { send(payload) }

      true
    }

    OnDestroy {
      main.post { stop() }
    }
  }

  private fun start(appId: String, simulator: Boolean) {
    if (sdk != null) {
      return
    }

    val context = context ?: return

    // Ce code tourne dans un `main.post` : une exception ici n'atteint pas le
    // try/catch de `garmin.ts`, elle tue l'app. Une montre qui ne démarre pas
    // n'est qu'un `unavailable`, la séance continue sans. `LinkageError` couvre
    // une classe du SDK introuvable (règles R8 manquantes, `consumer-rules.pro`).
    try {
      val instance = ConnectIQ.getInstance(
        context,
        if (simulator) IQConnectType.TETHERED else IQConnectType.WIRELESS,
      )

      sdk = instance
      app = IQApp(appId)
      this.simulator = simulator
      Log.d(TAG, "start (${if (simulator) "simulateur" else "montre"})")

      // `autoUI` à false : sans Garmin Connect, le SDK proposerait de l'installer
      // dans une boîte de dialogue. Une séance n'a pas à être interrompue pour
      // ça ; l'écran lit `unavailable` et continue sans montre.
      instance.initialize(context, false, object : ConnectIQListener {
        override fun onSdkReady() {
          ready = true
          attach(instance)
        }

        override fun onInitializeError(status: IQSdkErrorStatus) {
          Log.w(TAG, "SDK indisponible : $status")
          sdk = null
          emitStatus(STATUS_UNAVAILABLE, status.name)
        }

        override fun onSdkShutDown() {
          ready = false
        }
      })
    } catch (error: Exception) {
      failStart(error)
    } catch (error: LinkageError) {
      failStart(error)
    }
  }

  private fun failStart(error: Throwable) {
    Log.w(TAG, "démarrage impossible", error)
    sdk = null
    app = null
    this.simulator = false
    ready = false
    emitStatus(STATUS_UNAVAILABLE, error.javaClass.simpleName)
  }

  /** Écoute chaque montre connue : son état, et les messages de l'appli Kadens. */
  private fun attach(instance: ConnectIQ) {
    val target = app ?: return
    val known = try {
      instance.knownDevices.orEmpty()
    } catch (error: Exception) {
      emitStatus(STATUS_UNAVAILABLE, error.javaClass.simpleName)

      return
    }

    devices.clear()
    devices.addAll(known)

    if (known.isEmpty()) {
      emitStatus(STATUS_NO_DEVICE)

      return
    }

    for (device in known) {
      try {
        instance.registerForDeviceEvents(device) { changed, status -> onDeviceStatus(changed, status) }
        instance.registerForAppEvents(device, target) { _, _, data, status -> onMessages(data, status) }

        // Le simulateur n'envoie pas l'id de l'appli : ses messages arrivent
        // au nom d'une appli d'id vide (« Simulator App »), et le SDK ne les
        // livre qu'à l'écouteur inscrit pour cet id-là.
        if (simulator) {
          instance.registerForAppEvents(device, IQApp(SIMULATOR_APP_ID)) { _, _, data, status ->
            onMessages(data, status)
          }
        }
        onDeviceStatus(device, instance.getDeviceStatus(device))
      } catch (error: Exception) {
        emitStatus(STATUS_UNAVAILABLE, error.javaClass.simpleName)
      }
    }
  }

  private fun onDeviceStatus(device: IQDevice, status: IQDeviceStatus?) {
    val reachable = status == IQDeviceStatus.CONNECTED
    Log.d(TAG, "montre ${device.friendlyName} : $status")

    if (reachable) {
      connected.add(device.deviceIdentifier)
    } else {
      connected.remove(device.deviceIdentifier)
    }

    emitStatus(if (reachable) STATUS_CONNECTED else STATUS_DISCONNECTED, device.friendlyName)
  }

  /** La montre envoie un objet par message ; le SDK les livre en liste. */
  private fun onMessages(data: List<Any?>?, status: IQMessageStatus?) {
    Log.d(TAG, "reçu ($status) : $data")

    if (status != IQMessageStatus.SUCCESS || data == null) {
      return
    }

    for (item in data) {
      if (item is Map<*, *>) {
        sendEvent(EVENT_MESSAGE, toJs(item))
      }
    }
  }

  private fun send(payload: Map<String, Any?>) {
    val instance = sdk ?: return
    val target = app ?: return

    if (connected.isEmpty()) {
      Log.d(TAG, "aucune montre joignable, non envoyé : $payload")
    }

    for (device in devices) {
      if (device.deviceIdentifier !in connected) {
        continue
      }

      Log.d(TAG, "envoi à ${device.friendlyName} : $payload")

      try {
        // Le sort de l'envoi n'est pas suivi ici : la montre ne coche rien
        // sans accusé, et le téléphone renvoie la cible à chaque changement.
        instance.sendMessage(device, target, payload) { _, _, status ->
          if (status != IQMessageStatus.SUCCESS) {
            Log.w(TAG, "envoi échoué : $status")
          }
        }
      } catch (_: Exception) {
        // Montre partie entre deux, ou SDK coupé : le prochain `connected`
        // fera renvoyer la cible.
      }
    }
  }

  private fun stop() {
    val instance = sdk ?: return

    try {
      instance.unregisterAllForEvents()
    } catch (_: Exception) {
    }

    context?.let { context ->
      try {
        instance.shutdown(context)
      } catch (_: Exception) {
      }
    }

    sdk = null
    app = null
    simulator = false
    ready = false
    devices.clear()
    connected.clear()
  }

  private fun emitStatus(state: String, detail: String? = null) {
    sendEvent(EVENT_STATUS, mapOf("state" to state, "detail" to detail))
  }

  companion object {
    /** L'étiquette logcat : `adb logcat -s GarminLink`. */
    private const val TAG = "GarminLink"

    /** L'id d'appli sous lequel le simulateur Connect IQ envoie ses messages. */
    private const val SIMULATOR_APP_ID = ""

    private const val EVENT_MESSAGE = "message"
    private const val EVENT_STATUS = "status"

    private const val STATUS_UNAVAILABLE = "unavailable"
    private const val STATUS_NO_DEVICE = "no-device"
    private const val STATUS_CONNECTED = "connected"
    private const val STATUS_DISCONNECTED = "disconnected"

    /**
     * Un nombre JS arrive en `Double`. Un entier (une répétition, un `seq`)
     * repart en `Int`, sinon la montre lirait `8.0` et comparerait un `Float`
     * à un `Number`.
     */
    private fun integral(value: Any?): Any? {
      if (value is Double && value % 1.0 == 0.0 && value >= Int.MIN_VALUE && value <= Int.MAX_VALUE) {
        return value.toInt()
      }

      return value
    }

    /** Un dictionnaire Monkey C, en objet que le pont Expo sait passer au JS. */
    private fun toJs(map: Map<*, *>): Map<String, Any?> =
      map.entries.associate { (key, value) -> key.toString() to toJsValue(value) }

    private fun toJsValue(value: Any?): Any? = when (value) {
      is Map<*, *> -> toJs(value)
      is List<*> -> value.map { toJsValue(it) }
      is Number, is String, is Boolean, null -> value
      else -> value.toString()
    }
  }
}
