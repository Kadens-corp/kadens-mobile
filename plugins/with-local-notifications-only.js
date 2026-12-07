/**
 * Retire d'iOS la capacité « Push Notifications » (`aps-environment`).
 *
 * `expo-notifications` la pose d'office, sans option pour s'en passer. Or un
 * compte Apple gratuit ne peut pas la signer : le build pour un iPhone échoue
 * avant même de compiler. Kadens n'en a pas l'usage, ses alertes de repos sont
 * des notifications **locales**, programmées par le téléphone.
 *
 * **L'ordre dans `app.json` compte : ce plugin se déclare AVANT
 * `expo-notifications`.** Les mods s'exécutent du dernier déclaré au premier ;
 * placé après, celui-ci passerait trop tôt et la capacité reviendrait, sans bruit.
 *
 * À retirer le jour où l'app reçoit des push envoyés par le serveur.
 */

const { withEntitlementsPlist } = require('expo/config-plugins');

/**
 * @type {import('expo/config-plugins').ConfigPlugin}
 */
const withLocalNotificationsOnly = (config) =>
  withEntitlementsPlist(config, (modConfig) => {
    delete modConfig.modResults['aps-environment'];

    return modConfig;
  });

module.exports = withLocalNotificationsOnly;
