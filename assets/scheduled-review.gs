function refreshReport(){
 const s=SpreadsheetApp.getActiveSpreadsheet().getSheetByName('조치대장');
 if(!s)throw Error('같은 시트의 조치대장 탭을 확인하세요.');
 const [head,...all]=s.getDataRange().getDisplayValues();
 const i=['조치번호','근거 응답','행정 검토사항','담당 부서','상태'].map(k=>head.indexOf(k));
 if(i.includes(-1))throw Error('조치대장 머리글을 확인하세요.');
 const rows=all.filter(r=>r[i[0]]).map(r=>i.map(j=>r[j]));
 const open=rows.filter(r=>r[4]!=='반영 완료');
 const lock=LockService.getScriptLock();lock.waitLock(30000);
 try{const p=PropertiesService.getDocumentProperties(),id=p.getProperty('studentActionDoc');
 const d=id?DocumentApp.openById(id):DocumentApp.create('학생 의견 후속조치 현황');p.setProperty('studentActionDoc',d.getId());
 const b=d.getBody();b.clear();b.appendParagraph('학생 의견 후속조치 현황').setHeading(DocumentApp.ParagraphHeading.TITLE);
 b.appendParagraph(Utilities.formatDate(new Date(),'Asia/Seoul','yyyy-MM-dd HH:mm:ss')+' / 선별 조치 '+rows.length+'건 / 진행 대상 '+open.length+'건');
 b.appendTable([['번호','학생 응답','행정 조치','담당','상태'],...open]);console.log(d.getUrl());d.saveAndClose();
 }finally{lock.releaseLock();}
}