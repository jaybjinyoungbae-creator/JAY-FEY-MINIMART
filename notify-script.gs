/**
 * JAY FEY MINIMART - ส่งอีเมลแจ้งเมื่อมีออเดอร์ใหม่
 * วางทั้งไฟล์นี้ใน Google Apps Script (Code.gs) แล้ว Deploy เป็น Web app
 * - ส่งอีเมลหา "เจ้าของบัญชี Google ที่ deploy" (เปลี่ยนได้ที่ TO_EMAIL ด้านล่าง)
 * - ไม่เชื่อข้อมูลที่ส่งมาจากหน้าเว็บ: ดึงออเดอร์จริงจาก Firebase ด้วยรหัสออเดอร์เอง
 */
var PROJECT_ID = "pos-jay-fey-minimart";
var TO_EMAIL = "";           // เว้นว่าง = ส่งหาอีเมลของคุณเอง หรือใส่ เช่น "you@gmail.com"
var SHOP_APP_URL = "https://jaybjinyoungbae-creator.github.io/JAY-FEY-MINIMART/";

function doGet(e) {
  var p = (e && e.parameter) || {};
  var cache = CacheService.getScriptCache();
  var to = TO_EMAIL || Session.getEffectiveUser().getEmail();

  if (p.test) {
    if (cache.get("test")) return out("wait");
    cache.put("test", "1", 30);
    MailApp.sendEmail(to, "✅ ทดสอบแจ้งเตือนออเดอร์ JAY FEY", "ถ้าเห็นอีเมลนี้ แปลว่าระบบแจ้งเตือนออเดอร์ทางอีเมลใช้งานได้แล้ว\n\nเปิดแอปร้าน: " + SHOP_APP_URL);
    return out("test-sent");
  }

  var id = p.id || "";
  if (!/^[A-Za-z0-9]{10,40}$/.test(id)) return out("bad-id");
  if (cache.get("o" + id)) return out("duplicate");
  cache.put("o" + id, "1", 3600);

  var res = UrlFetchApp.fetch("https://firestore.googleapis.com/v1/projects/" + PROJECT_ID + "/databases/(default)/documents/orders/" + id, { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) return out("not-found");
  var f = JSON.parse(res.getContentText()).fields || {};

  var created = Number(num(f.createdAt));
  if (!created || Math.abs(Date.now() - created) > 15 * 60 * 1000) return out("too-old");   // กันคนยิงซ้ำด้วยรหัสเก่า

  var items = ((f.items && f.items.arrayValue && f.items.arrayValue.values) || []).map(function (v) {
    var m = v.mapValue.fields;
    return "- " + str(m.name) + " x" + num(m.qty) + (m.price ? "  (฿" + num(m.price) + ")" : "");
  });
  var pay = str(f.paymentMethod) === "qr" ? "โอน/QR (มีสลิปแนบ ดูในแอป)" : "เงินสดปลายทาง";
  var body = "ห้อง: " + str(f.room) + "\nเบอร์: " + str(f.phone) + "\nยอดรวม: ฿" + num(f.total) + "\nจ่ายเงิน: " + pay +
    "\n\nรายการ:\n" + items.join("\n") + "\n\nเปิดแอปร้านเพื่อรับออเดอร์: " + SHOP_APP_URL;
  MailApp.sendEmail(to, "🛒 ออเดอร์ใหม่ ห้อง " + str(f.room) + " ฿" + num(f.total), body);
  return out("sent");
}

function str(v) { return v && v.stringValue !== undefined ? v.stringValue : ""; }
function num(v) { return v ? (v.integerValue !== undefined ? v.integerValue : (v.doubleValue !== undefined ? v.doubleValue : 0)) : 0; }
function out(t) { return ContentService.createTextOutput(t); }
