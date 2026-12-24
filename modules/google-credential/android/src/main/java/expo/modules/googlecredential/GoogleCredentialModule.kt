package expo.modules.googlecredential

import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialException
import androidx.credentials.exceptions.NoCredentialException
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.android.libraries.identity.googleid.GoogleIdTokenParsingException
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * "Continuar con Google" nativo en Android (Credential Manager).
 *
 * signIn(serverClientId) abre la hoja de Google para elegir cuenta y devuelve el id_token
 * (su "aud" es serverClientId, el ID de cliente WEB, que el servidor acepta), o null si la
 * persona la cierra. Google solo la abre si en el mismo proyecto de Google Cloud hay un
 * cliente Android con este paquete y la huella SHA-1 de la firma con la que se instaló la app.
 */
class GoogleCredentialModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("GoogleCredential")

    AsyncFunction("signIn") Coroutine { serverClientId: String ->
      val activity = appContext.currentActivity
        ?: throw CodedException("ERR_GOOGLE_NO_ACTIVITY", "La app no está en primer plano.", null)
      val request = GetCredentialRequest.Builder()
        .addCredentialOption(GetSignInWithGoogleOption.Builder(serverClientId).build())
        .build()

      val response = try {
        CredentialManager.create(activity).getCredential(activity, request)
      } catch (e: GetCredentialCancellationException) {
        return@Coroutine null
      } catch (e: NoCredentialException) {
        throw CodedException("ERR_GOOGLE_NO_ACCOUNT", "No hay cuentas de Google en el teléfono.", e)
      } catch (e: GetCredentialException) {
        throw CodedException("ERR_GOOGLE_FAILED", "${e.type}: ${e.message}", e)
      }

      val credential = response.credential
      if (credential !is CustomCredential ||
        credential.type != GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL
      ) {
        throw CodedException("ERR_GOOGLE_FAILED", "Google devolvió otro tipo de credencial: ${credential.type}", null)
      }
      try {
        GoogleIdTokenCredential.createFrom(credential.data).idToken
      } catch (e: GoogleIdTokenParsingException) {
        throw CodedException("ERR_GOOGLE_FAILED", "No se pudo leer el id_token de Google.", e)
      }
    }
  }
}
