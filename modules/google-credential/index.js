/**
 * modules/google-credential
 *
 * "Continuar con Google" nativo en Android (Credential Manager, ver
 * android/src/main/java/expo/modules/googlecredential/GoogleCredentialModule.kt). Google ya no
 * deja usar el navegador con esquema propio (expo-auth-session) en clientes Android nuevos.
 * En web, iOS o Expo Go el módulo no existe: ahí sigue expo-auth-session (ver GoogleButton).
 */
import { requireOptionalNativeModule } from 'expo';

const native = requireOptionalNativeModule('GoogleCredential');

export const isAvailable = () => native != null;

/**
 * Abre la hoja de Google para elegir cuenta. Devuelve el id_token, o null si la persona la
 * cerró. Si falla, el error trae `code`: ERR_GOOGLE_NO_ACCOUNT (no hay cuentas de Google en el
 * teléfono) o ERR_GOOGLE_FAILED (Google no respondió o el proyecto de Google Cloud no reconoce
 * esta app: paquete + SHA-1 de la firma).
 */
export const signIn = (serverClientId) => native.signIn(serverClientId);
