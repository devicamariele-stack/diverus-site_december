// Code.gs — форма DIVERUS.
// Расширения -> Apps Script -> вставить -> Развернуть -> Веб-приложение -> "Развернуть новую версию"
// (URL не меняется), доступ "Все", выполнять "Я" (права Gmail + Sheets).
var NOTIFY_EMAIL = "stanislav.zhemaitis@diverus.com";
var SHEET_NAME = "Заявки";
var MIN_INTERVAL_MS = 30000;

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(12000);
    var payload = {};
    try {
      var raw = e.postData.contents || "";
      if (raw.trim().charAt(0) === "{") {
        payload = JSON.parse(raw);                    // новый клиент: text/plain JSON
      } else {
        raw.split("&").forEach(function (pair) {     // старый клиент: url-encoded (совместимость)
          var kv = pair.split("=");
          if (kv.length === 2) payload[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1]);
        });
      }
    } catch (err) { return out({ ok: false, error: "bad_request", message: "Тело запроса не распознано." }); }

    if (payload.company && String(payload.company).trim()) return out({ ok: true }); // honeypot: тихо

    var errors = serverValidate(payload);
    if (errors.length) return out({ ok: false, error: "validation", errors: errors });

    var phoneKey = phoneDigits(payload.phone).slice(0, 11) || ("anon_" + String(Math.random()).slice(2));
    var rl = PropertiesService.getUserProperties().getProperty("rl_" + phoneKey);
    if (rl && (Date.now() - Number(rl)) < MIN_INTERVAL_MS) {
      return out({ ok: false, error: "rate_limit", message: "Слишком часто. Попробуйте через минуту." });
    }

    var now = new Date();
    var name = String(payload.name || "").trim();
    var phone = String(payload.phone || "").trim();
    var email = String(payload.email || "").trim();
    var message = String(payload.message || "").trim();
    var consent = payload.consent === true ? "согласие: да" : "согласие: нет";

    var sheet = getSheet();
    sheet.appendRow([now, name, phone, email, message, consent]);
    PropertiesService.getUserProperties().setProperty("rl_" + phoneKey, String(Date.now()));

    // Письмо: полный текст новой строки (все поля)
    try {
      var bodyHtml =
        "<div style=\"font-family:Arial,sans-serif;font-size:14px;line-height:1.6\">" +
        "<h3 style=\"margin:0 0 12px\">Новая заявка DIVERUS</h3>" +
        "<table cellpadding=\"6\" cellspacing=\"0\" border=\"1\" style=\"border-collapse:collapse;border-color:#ddd\">" +
        "<tr><td style=\"background:#f5f5f5\"><b>Дата</b></td><td>" + formatDate(now) + "</td></tr>" +
        "<tr><td style=\"background:#f5f5f5\"><b>Имя</b></td><td>" + escapeHtml(name) + "</td></tr>" +
        "<tr><td style=\"background:#f5f5f5\"><b>Телефон</b></td><td>" + escapeHtml(phone) + "</td></tr>" +
        "<tr><td style=\"background:#f5f5f5\"><b>Email</b></td><td>" + escapeHtml(email || "-") + "</td></tr>" +
        "<tr><td style=\"background:#f5f5f5\"><b>Сообщение</b></td><td>" + escapeHtml(message || "-") + "</td></tr>" +
        "<tr><td style=\"background:#f5f5f5\"><b>Согласие</b></td><td>" + consent + "</td></tr>" +
        "</table>" +
        "</div>";
      var bodyText =
        "Новая заявка DIVERUS\n" +
        "Дата: " + formatDate(now) + "\n" +
        "Имя: " + name + "\n" +
        "Телефон: " + phone + "\n" +
        "Email: " + (email || "-") + "\n" +
        "Сообщение: " + (message || "-") + "\n" +
        "Согласие: " + consent;
      MailApp.sendEmail({
        to: NOTIFY_EMAIL,
        subject: "Новая заявка DIVERUS — " + (name || "без имени"),
        body: bodyText,
        htmlBody: bodyHtml
      });
    } catch (mailErr) { console.error("MailApp: " + mailErr); }

    return out({ ok: true });
  } finally { lock.releaseLock(); }
}

function formatDate(d) {
  // ДД.ММ.ГГГГ ЧЧ:ММ (локальное время скрипта)
  function p(n) { return n < 10 ? "0" + n : "" + n; }
  return p(d.getDate()) + "." + p(d.getMonth() + 1) + "." + d.getFullYear() + " " + p(d.getHours()) + ":" + p(d.getMinutes());
}

function escapeHtml(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function phoneDigits(v) { return String(v || "").replace(/[^0-9]/g, ""); }

function serverValidate(p) {
  var errors = [], reName = /^[А-Яа-яЁёA-Za-z][А-Яа-яЁёA-Za-z \-]{1,49}$/, reEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var name = String(p.name || "").trim();
  if (!reName.test(name)) errors.push({ field: "name", message: "Имя: 2-50 символов, только буквы" });
  var d = phoneDigits(p.phone);
  if (!(d.length === 11 && (d.charAt(0) === "7" || d.charAt(0) === "8"))) errors.push({ field: "phone", message: "Телефон: 11 цифр, начиная с +7 или 8" });
  var email = String(p.email || "").trim();
  if (email && (!reEmail.test(email) || email.length > 100)) errors.push({ field: "email", message: "Email: некорректный формат" });
  if (String(p.message || "").length > 1000) errors.push({ field: "message", message: "Сообщение: максимум 1000 символов" });
  if (p.consent !== true) errors.push({ field: "consent", message: "Необходимо согласие на обработку данных" });
  return errors;
}

function getSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(["Дата", "Имя", "Телефон", "Email", "Сообщение", "Согласие"]);
    sheet.getRange("A1:F1").setFontWeight("bold");
  }
  return sheet;
}

function out(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}