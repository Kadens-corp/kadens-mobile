# Le SDK Connect IQ, gardé tel quel dans le build release.
#
# R8 renomme les classes qu'il croit privées à l'app. Celles du SDK ne le sont
# pas : IQDevice, IQApp et IQMessage sont des Parcelable échangés avec l'appli
# Garmin Connect, qui les écrit sous leur vrai nom. Renommées, elles ne se
# relisent plus (BadParcelableException) et l'app quitte, sans qu'aucun
# try/catch du module ne puisse l'arrêter : l'erreur part d'un récepteur du SDK.
# C'est ce qui a fait planter la 1.7.0 à l'ouverture d'une séance.
#
# L'AAR de Garmin ne fournit aucune règle. Elles vivent ici, avec le module,
# et non dans android/app/proguard-rules.pro que `expo prebuild` régénère.
# Le debug ne minifie pas : seul un build release vérifie ce fichier.
-keep class com.garmin.android.connectiq.** { *; }
-keep class com.garmin.android.apps.connectmobile.connectiq.** { *; }
-keep class com.garmin.monkeybrains.** { *; }
