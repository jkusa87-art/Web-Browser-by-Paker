package io.github.jkusa87art.webbrowser

import android.app.Activity
import android.app.AlertDialog
import android.app.DatePickerDialog
import android.app.TimePickerDialog
import android.net.Uri
import android.text.InputType
import android.widget.EditText
import android.widget.LinearLayout
import org.mozilla.geckoview.AllowOrDeny
import org.mozilla.geckoview.GeckoResult
import org.mozilla.geckoview.GeckoSession
import org.mozilla.geckoview.GeckoSession.PromptDelegate
import java.util.Calendar

private typealias Answer = GeckoResult<PromptDelegate.PromptResponse>

/** Okienka, o które proszą strony: komunikaty, pytania, listy wyboru, daty, logowanie HTTP i wybór plików. */
class Prompts(private val a: Activity, private val pick: (List<String>, Boolean, (List<Uri>) -> Unit) -> Unit) : PromptDelegate {
    private fun box(title: String?, text: String?) = AlertDialog.Builder(a).setTitle(title?.ifEmpty { null }).setMessage(text?.ifEmpty { null })
    private fun show(b: AlertDialog.Builder, r: Answer, p: PromptDelegate.BasePrompt): Answer { if (a.isFinishing) return GeckoResult.fromValue(p.dismiss()); b.setOnDismissListener { if (!p.isComplete) r.complete(p.dismiss()) }.show(); return r }
    private fun field(value: String?, secret: Boolean = false, hint: String? = null) = EditText(a).apply { setText(value.orEmpty()); this.hint = hint; if (secret) inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD }
    private fun column(vararg v: android.view.View) = LinearLayout(a).apply { orientation = LinearLayout.VERTICAL; val d = (20 * resources.displayMetrics.density).toInt(); setPadding(d, 0, d, 0); v.forEach { addView(it) } }

    override fun onAlertPrompt(s: GeckoSession, p: PromptDelegate.AlertPrompt): Answer { val r = Answer(); return show(box(p.title, p.message).setPositiveButton(android.R.string.ok, null), r, p) }
    override fun onButtonPrompt(s: GeckoSession, p: PromptDelegate.ButtonPrompt): Answer { val r = Answer(); return show(box(p.title, p.message).setPositiveButton(android.R.string.ok) { _, _ -> r.complete(p.confirm(PromptDelegate.ButtonPrompt.Type.POSITIVE)) }.setNegativeButton(android.R.string.cancel) { _, _ -> r.complete(p.confirm(PromptDelegate.ButtonPrompt.Type.NEGATIVE)) }, r, p) }
    override fun onTextPrompt(s: GeckoSession, p: PromptDelegate.TextPrompt): Answer { val r = Answer(); val e = field(p.defaultValue); return show(box(p.title, p.message).setView(column(e)).setPositiveButton(android.R.string.ok) { _, _ -> r.complete(p.confirm(e.text.toString())) }.setNegativeButton(android.R.string.cancel, null), r, p) }
    override fun onAuthPrompt(s: GeckoSession, p: PromptDelegate.AuthPrompt): Answer {
        val r = Answer(); val only = p.authOptions.flags and PromptDelegate.AuthPrompt.AuthOptions.Flags.ONLY_PASSWORD != 0; val u = field(p.authOptions.username, false, "…"); val w = field(p.authOptions.password, true, "••••")
        return show(box(p.title, p.message).setView(if (only) column(w) else column(u, w)).setPositiveButton(android.R.string.ok) { _, _ -> r.complete(if (only) p.confirm(w.text.toString()) else p.confirm(u.text.toString(), w.text.toString())) }.setNegativeButton(android.R.string.cancel, null), r, p)
    }
    override fun onChoicePrompt(s: GeckoSession, p: PromptDelegate.ChoicePrompt): Answer {
        val r = Answer(); val all = ArrayList<PromptDelegate.ChoicePrompt.Choice>(); fun add(l: Array<out PromptDelegate.ChoicePrompt.Choice>) { for (c in l) { val k = c.items; if (k != null) add(k) else if (!c.separator && !c.disabled) all.add(c) } }; add(p.choices); val names = all.map { it.label as CharSequence }.toTypedArray(); val b = AlertDialog.Builder(a).setTitle(p.title?.ifEmpty { null })
        if (p.type == PromptDelegate.ChoicePrompt.Type.MULTIPLE) { val on = BooleanArray(all.size) { all[it].selected }; b.setMultiChoiceItems(names, on) { _, i, v -> on[i] = v }.setPositiveButton(android.R.string.ok) { _, _ -> r.complete(p.confirm(all.filterIndexed { i, _ -> on[i] }.map { it.id }.toTypedArray())) }.setNegativeButton(android.R.string.cancel, null) }
        else b.setSingleChoiceItems(names, all.indexOfFirst { it.selected }) { d, i -> r.complete(p.confirm(all[i])); d.dismiss() }
        return show(b, r, p)
    }
    override fun onDateTimePrompt(s: GeckoSession, p: PromptDelegate.DateTimePrompt): Answer {
        val r = Answer(); val c = Calendar.getInstance(); val v = p.defaultValue.orEmpty(); Regex("(\\d{4})-(\\d{2})(?:-(\\d{2}))?").find(v)?.let { m -> c.set(m.groupValues[1].toInt(), m.groupValues[2].toInt() - 1, m.groupValues[3].toIntOrNull() ?: 1) }; Regex("(\\d{2}):(\\d{2})").find(v)?.let { m -> c.set(Calendar.HOUR_OF_DAY, m.groupValues[1].toInt()); c.set(Calendar.MINUTE, m.groupValues[2].toInt()) }
        val T = PromptDelegate.DateTimePrompt.Type.TIME; val end = { if (!p.isComplete) r.complete(p.dismiss()) }
        fun time(date: String) { TimePickerDialog(a, { _, h, m -> r.complete(p.confirm(date + "%02d:%02d".format(java.util.Locale.ROOT, h, m))) }, c.get(Calendar.HOUR_OF_DAY), c.get(Calendar.MINUTE), true).apply { setOnDismissListener { end() } }.show() }
        if (p.type == T) { time(""); return r }
        var next = false; DatePickerDialog(a, { _, y, m, d -> val day = "%04d-%02d-%02d".format(java.util.Locale.ROOT, y, m + 1, d); when (p.type) { PromptDelegate.DateTimePrompt.Type.DATETIME_LOCAL -> { next = true; time(day + "T") }; PromptDelegate.DateTimePrompt.Type.MONTH -> r.complete(p.confirm(day.take(7))); PromptDelegate.DateTimePrompt.Type.WEEK -> { val k = java.time.LocalDate.parse(day); r.complete(p.confirm("%04d-W%02d".format(java.util.Locale.ROOT, k.get(java.time.temporal.IsoFields.WEEK_BASED_YEAR), k.get(java.time.temporal.IsoFields.WEEK_OF_WEEK_BASED_YEAR)))) }; else -> r.complete(p.confirm(day)) } }, c.get(Calendar.YEAR), c.get(Calendar.MONTH), c.get(Calendar.DAY_OF_MONTH)).apply { setOnDismissListener { if (!next) end() } }.show(); return r
    }
    override fun onColorPrompt(s: GeckoSession, p: PromptDelegate.ColorPrompt): Answer { val r = Answer(); val e = field(p.defaultValue ?: "#000000"); return show(box(p.title, null).setView(column(e)).setPositiveButton(android.R.string.ok) { _, _ -> val v = e.text.toString().trim(); r.complete(if (Regex("#[0-9a-fA-F]{6}").matches(v)) p.confirm(v) else p.dismiss()) }.setNegativeButton(android.R.string.cancel, null), r, p) }
    override fun onFilePrompt(s: GeckoSession, p: PromptDelegate.FilePrompt): Answer { val r = Answer(); val many = p.type == PromptDelegate.FilePrompt.Type.MULTIPLE; pick(p.mimeTypes?.toList().orEmpty(), many) { l -> r.complete(if (l.isEmpty()) p.dismiss() else if (many) p.confirm(a, l.toTypedArray()) else p.confirm(a, l[0])) }; return r }
    override fun onPopupPrompt(s: GeckoSession, p: PromptDelegate.PopupPrompt): Answer = GeckoResult.fromValue(p.confirm(AllowOrDeny.DENY)) // okna otwierane bez dotknięcia strony
    override fun onBeforeUnloadPrompt(s: GeckoSession, p: PromptDelegate.BeforeUnloadPrompt): Answer = GeckoResult.fromValue(p.confirm(AllowOrDeny.ALLOW))
}
