package io.github.jkusa87art.webbrowser

import android.app.Activity
import android.content.Context
import android.hardware.biometrics.BiometricManager
import android.hardware.biometrics.BiometricPrompt
import android.os.Build
import android.os.CancellationSignal
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import android.util.Log
import org.json.JSONObject
import java.io.File
import java.security.KeyStore
import java.security.SecureRandom
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.PBEKeySpec
import javax.crypto.spec.SecretKeySpec

/** Plik z hasłami zaszyfrowany hasłem głównym (PBKDF2-HMAC-SHA256, 600 000 powtórzeń, AES-256-GCM). Klucz jest tylko w pamięci; odcisk palca odblokowuje jego kopię zamkniętą w sprzętowym magazynie kluczy. */
class Vault(private val a: Activity) {
    private val file = File(a.filesDir, "hasla.dat")
    private val bio = a.getSharedPreferences("odcisk", Context.MODE_PRIVATE)
    private var key: ByteArray? = null
    private var salt = ByteArray(0)
    private companion object { const val ROUNDS = 600000; const val ALIAS = "hasla-odcisk"; const val GCM = "AES/GCM/NoPadding" }
    private fun b(x: ByteArray) = Base64.encodeToString(x, Base64.NO_WRAP)
    private fun d(s: String) = Base64.decode(s, Base64.NO_WRAP)
    private fun derive(pass: String, s: ByteArray, n: Int) = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(PBEKeySpec(pass.toCharArray(), s, n, 256)).encoded
    private fun read(k: ByteArray): String { val o = JSONObject(file.readText()); val c = Cipher.getInstance(GCM); c.init(Cipher.DECRYPT_MODE, SecretKeySpec(k, "AES"), GCMParameterSpec(128, d(o.getString("iv")))); return String(c.doFinal(d(o.getString("data"))), Charsets.UTF_8) }

    fun exists() = file.exists()
    @Synchronized fun open(pass: String): String = try { val o = JSONObject(file.readText()); val s = d(o.getString("salt")); val k = derive(pass, s, o.getInt("rounds")); read(k).also { key = k; salt = s } } catch (e: Exception) { "" }
    @Synchronized fun create(pass: String) { val s = ByteArray(16).also { SecureRandom().nextBytes(it) }; key = derive(pass, s, ROUNDS); salt = s; bioOff() }
    @Synchronized fun save(text: String) {
        val k = key ?: return; val c = Cipher.getInstance(GCM); c.init(Cipher.ENCRYPT_MODE, SecretKeySpec(k, "AES")); val data = c.doFinal(text.toByteArray())
        val t = File(file.path + ".tmp"); t.outputStream().use { it.write(JSONObject().put("v", 1).put("rounds", ROUNDS).put("salt", b(salt)).put("iv", b(c.iv)).put("data", b(data)).toString().toByteArray()); it.fd.sync() }; if (!t.renameTo(file)) throw IllegalStateException("zapis haseł"); Log.i("PakerWeb", "sejf: zapisany")
    }
    @Synchronized fun lock() { if (key != null) Log.i("PakerWeb", "sejf: zablokowany"); key?.fill(0); key = null }

    /* odcisk palca lub twarz (Android 10+) */
    fun bioReady(): Boolean = if (Build.VERSION.SDK_INT < 29) false else try { val m = a.getSystemService(BiometricManager::class.java); if (Build.VERSION.SDK_INT >= 30) m.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG) == BiometricManager.BIOMETRIC_SUCCESS else @Suppress("DEPRECATION") (m.canAuthenticate() == BiometricManager.BIOMETRIC_SUCCESS) } catch (e: Exception) { false }
    fun bioOff() { bio.edit().clear().apply(); try { KeyStore.getInstance("AndroidKeyStore").apply { load(null) }.deleteEntry(ALIAS) } catch (e: Exception) { /* nie było */ } }
    fun bioSet(title: String, cancel: String, done: (Boolean) -> Unit) {
        val k = key?.copyOf() ?: return done(false)
        try {
            bioOff(); val g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore"); g.init(KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).setUserAuthenticationRequired(true).setInvalidatedByBiometricEnrollment(true).build())
            val c = Cipher.getInstance(GCM); c.init(Cipher.ENCRYPT_MODE, g.generateKey()); prompt(c, title, cancel) { x -> if (x == null) { bioOff(); done(false) } else { val e = x.doFinal(k); bio.edit().putString("iv", b(x.iv)).putString("klucz", b(e)).apply(); done(true) } }
        } catch (e: Exception) { Log.w("PakerWeb", "odcisk: " + e.message); bioOff(); done(false) }
    }
    fun bioOpen(title: String, cancel: String, done: (String) -> Unit) {
        try {
            val iv = bio.getString("iv", null); val w = bio.getString("klucz", null); if (iv == null || w == null) return done("")
            val s = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }.getKey(ALIAS, null) as SecretKey; val c = Cipher.getInstance(GCM); c.init(Cipher.DECRYPT_MODE, s, GCMParameterSpec(128, d(iv)))
            prompt(c, title, cancel) { x -> done(if (x == null) "" else try { val k = x.doFinal(d(w)); val t = read(k); synchronized(this) { key = k; salt = d(JSONObject(file.readText()).getString("salt")) }; t } catch (e: Exception) { "" }) }
        } catch (e: Exception) { Log.w("PakerWeb", "odcisk: " + e.message); done("") } // np. dodano nowy odcisk: zostaje hasło główne
    }
    private fun prompt(c: Cipher, title: String, cancel: String, done: (Cipher?) -> Unit) {
        if (Build.VERSION.SDK_INT < 29) return done(null); var end = false; val once = { x: Cipher? -> if (!end) { end = true; done(x) } }
        BiometricPrompt.Builder(a).setTitle(title).setNegativeButton(cancel, a.mainExecutor) { _, _ -> once(null) }.build().authenticate(BiometricPrompt.CryptoObject(c), CancellationSignal(), a.mainExecutor, object : BiometricPrompt.AuthenticationCallback() {
            override fun onAuthenticationSucceeded(r: BiometricPrompt.AuthenticationResult) { once(r.cryptoObject?.cipher) }
            override fun onAuthenticationError(code: Int, m: CharSequence) { once(null) }
        })
    }
}
