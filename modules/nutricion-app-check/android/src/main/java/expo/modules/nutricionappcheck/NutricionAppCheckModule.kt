package expo.modules.nutricionappcheck

import com.google.firebase.FirebaseApp
import com.google.firebase.FirebaseOptions
import com.google.firebase.appcheck.FirebaseAppCheck
import com.google.firebase.appcheck.playintegrity.PlayIntegrityAppCheckProviderFactory
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Firebase App Check tokens attested by Play Integrity, for the Firebase JS
 * SDK (docs/DECISIONES.md D-25). The app uses the JS SDK everywhere, which on
 * React Native can only get App Check tokens through a CustomProvider: this
 * module is that provider's native half.
 *
 * The native Firebase app is created from the Android app's ids (no
 * google-services.json) under its own name, so it never clashes with others.
 */
class NutricionAppCheckModule : Module() {
  private var appCheck: FirebaseAppCheck? = null

  override fun definition() = ModuleDefinition {
    Name("NutricionAppCheck")

    Function("configure") { projectId: String, appId: String, apiKey: String ->
      val context = appContext.reactContext?.applicationContext
        ?: throw CodedException("ERR_NO_CONTEXT", "The Android context is not available", null)
      val app = FirebaseApp.getApps(context).firstOrNull { it.name == APP_NAME }
        ?: FirebaseApp.initializeApp(
          context,
          FirebaseOptions.Builder()
            .setProjectId(projectId)
            .setApplicationId(appId)
            .setApiKey(apiKey)
            .build(),
          APP_NAME,
        )
      val instance = FirebaseAppCheck.getInstance(app)
      instance.installAppCheckProviderFactory(PlayIntegrityAppCheckProviderFactory.getInstance())
      appCheck = instance
    }

    AsyncFunction("getToken") { forceRefresh: Boolean, promise: Promise ->
      val instance = appCheck
      if (instance == null) {
        promise.reject("ERR_NOT_CONFIGURED", "App Check has not been configured", null)
        return@AsyncFunction
      }
      instance.getAppCheckToken(forceRefresh)
        .addOnSuccessListener { result ->
          promise.resolve(
            mapOf(
              "token" to result.token,
              "expireTimeMillis" to result.expireTimeMillis.toDouble(),
            ),
          )
        }
        .addOnFailureListener { error ->
          promise.reject("ERR_APP_CHECK", error.message ?: "App Check failed", error)
        }
    }
  }

  companion object {
    private const val APP_NAME = "nutricion-app-check"
  }
}
