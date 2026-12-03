/**
 * Friends Calendar - Google Apps Script backend
 * Setup: Apps Script > Project Settings > Script properties:
 * SPREADSHEET_ID = your Google Sheet ID
 * GROUP_PIN = a private group passcode
 */
function doGet(e) {
  var p = (e && e.parameter) || {};
  var callback = String(p.callback || "callback");
  if (!/^[A-Za-z_$][0-9A-Za-z_$\.]*$/.test(callback)) callback = "callback";
  var result;
  try {
    var pin = String(p.pin || "");
    if (!pin || pin !== PropertiesService.getScriptProperties().getProperty("GROUP_PIN")) {
      throw new Error("群組通關碼不正確，請向群組管理者確認。");
    }
    var action = String(p.action || "");
    var name = clean_(p.name, 24);
    if (action === "join") {
      if (!name) throw new Error("請輸入暱稱。");
      addMember_(name);
      result = {ok:true,data:{joined:true}};
    } else if (action === "getData") {
      if (!name) throw new Error("請輸入暱稱。");
      addMember_(name);
      result = {ok:true,data:getData_(name)};
    } else {
      var payload = p.payload ? JSON.parse(p.payload) : {};
      if (!name) throw new Error("請輸入暱稱。");
      addMember_(name);
      if (action === "saveAvailability") {
        saveAvailability_(name,payload);
        result = {ok:true,data:{saved:true}};
      } else if (action === "addEvent") {
        addEvent_(name,payload);
        result = {ok:true,data:{saved:true}};
      } else if (action === "deleteEvent") {
        deleteEvent_(name,payload);
        result = {ok:true,data:{deleted:true}};
      } else {
        throw new Error("未知的操作。");
      }
    }
  } catch (err) {
    result = {ok:false,error:String(err.message || err)};
  }
  return ContentService.createTextOutput(callback + "(" + JSON.stringify(result) + ");")
    .setMimeType(ContentService.MimeType.JAVASCRIPT);
}

function setup() {
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty("SPREADSHEET_ID")) throw new Error("請先在 Script Properties 設定 SPREADSHEET_ID。");
  var ss = SpreadsheetApp.openById(props.getProperty("SPREADSHEET_ID"));
  ensureSheet_(ss,"Members",["name","createdAt"]);
  ensureSheet_(ss,"Availability",["name","date","updatedAt"]);
  ensureSheet_(ss,"Events",["id","title","date","type","createdBy","createdAt"]);
  Logger.log("Setup complete: " + ss.getUrl());
}
function ensureSheet_(ss,name,headers) {
  var sh=ss.getSheetByName(name)||ss.insertSheet(name);
  if(sh.getLastRow()===0) sh.appendRow(headers);
}
function ss_() {
  var id=PropertiesService.getScriptProperties().getProperty("SPREADSHEET_ID");
  if(!id) throw new Error("管理者尚未設定試算表。");
  return SpreadsheetApp.openById(id);
}
function clean_(v,max) { return String(v||"").replace(/[<>]/g,"").trim().slice(0,max); }
function rows_(sheet) {
  var values=sheet.getDataRange().getValues();
  if(values.length<2)return [];
  return values.slice(1).map(function(r){return r;});
}
function addMember_(name) {
  var sh=ss_().getSheetByName("Members");
  var found=rows_(sh).some(function(r){return String(r[0])===name;});
  if(!found) sh.appendRow([name,new Date()]);
}
function getData_(name) {
  var ss=ss_(), members=rows_(ss.getSheetByName("Members")).map(function(r){return {name:String(r[0])};});
  var availability=rows_(ss.getSheetByName("Availability")).map(function(r){return {name:String(r[0]),date:formatDate_(r[1])};});
  var events=rows_(ss.getSheetByName("Events")).map(function(r){return {id:String(r[0]),title:String(r[1]),date:formatDate_(r[2]),type:String(r[3]),createdBy:String(r[4])};});
  return {members:members,availability:availability,events:events};
}
function formatDate_(v) {
  if(v instanceof Date) return Utilities.formatDate(v,Session.getScriptTimeZone(),"yyyy-MM-dd");
  return String(v);
}
function validDate_(s) { return /^\d{4}-\d{2}-\d{2}$/.test(String(s)); }
function saveAvailability_(name,p) {
  var month=String(p.month||"");
  if(!/^\d{4}-\d{2}$/.test(month)) throw new Error("月份格式不正確。");
  var dates=Array.isArray(p.dates)?p.dates:[];
  if(dates.length>31 || dates.some(function(d){return !validDate_(d)||d.slice(0,7)!==month;})) throw new Error("日期資料不正確。");
  var sh=ss_().getSheetByName("Availability"), values=sh.getDataRange().getValues();
  for(var i=values.length-1;i>=1;i--){
    if(String(values[i][0])===name && formatDate_(values[i][1]).slice(0,7)===month) sh.deleteRow(i+1);
  }
  var now=new Date();
  dates.forEach(function(d){sh.appendRow([name,d,now]);});
}
function addEvent_(name,p) {
  var title=clean_(p.title,60), date=String(p.date||""), type=String(p.type||"other");
  if(!title||!validDate_(date)) throw new Error("請填寫正確的事項名稱及日期。");
  if(["birthday","anniversary","meetup","other"].indexOf(type)<0) type="other";
  ss_().getSheetByName("Events").appendRow([Utilities.getUuid(),title,date,type,name,new Date()]);
}
function deleteEvent_(name,p) {
  var id=String(p.id||""), sh=ss_().getSheetByName("Events"), values=sh.getDataRange().getValues();
  for(var i=1;i<values.length;i++){
    if(String(values[i][0])===id && String(values[i][4])===name){sh.deleteRow(i+1);return;}
  }
  throw new Error("找不到這筆資料，或你不是建立者。");
}