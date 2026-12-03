function refreshReport() {
  // Use the ID of your own practice spreadsheet.
  const spreadsheetId = '__PRACTICE_SHEET_ID__';
  if (spreadsheetId === '__PRACTICE_' + 'SHEET_ID__') {
    throw new Error('실습 사이트에 개인 시트 주소를 넣고 코드를 다시 복사하세요.');
  }

  const book = SpreadsheetApp.openById(spreadsheetId);
  const sheet = book.getSheetByName('조치대장');
  if (!sheet) throw new Error(book.getUrl() + '에서 조치대장 탭을 확인하세요.');

  const [header, ...data] = sheet.getDataRange().getDisplayValues();
  const titles = ['조치번호', '근거 응답', '행정 검토사항', '담당 부서', '상태'];
  const columns = titles.map(title => header.indexOf(title));
  if (columns.includes(-1)) throw new Error('조치대장 첫 행에서 필수 머리글을 확인하세요.');

  const rows = data.filter(row => row[columns[0]]).map(row => columns.map(column => row[column]));
  const pending = rows.filter(row => row[4].trim() !== '반영 완료');
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const props = PropertiesService.getScriptProperties();
    const key = 'studentActionDoc:' + spreadsheetId;
    let reportId = props.getProperty(key);

    // Reuse a report created by the previous lesson code only in its original bound sheet.
    const boundSheet = SpreadsheetApp.getActiveSpreadsheet();
    if (!reportId && boundSheet && boundSheet.getId() === spreadsheetId) {
      reportId = PropertiesService.getDocumentProperties()?.getProperty('studentActionDoc');
    }
    const report = reportId
      ? DocumentApp.openById(reportId)
      : DocumentApp.create('학생 의견 후속조치 현황');
    props.setProperty(key, report.getId());

    const url = report.getUrl();
    const updatedAt = Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss');
    const body = report.getBody();
    body.clear();
    body.appendParagraph('학생 의견 후속조치 현황').setHeading(DocumentApp.ParagraphHeading.TITLE);
    body.appendParagraph(updatedAt + ' / 선별 조치 ' + rows.length + '건 / 진행 대상 ' + pending.length + '건');
    body.appendParagraph('원본 조치대장: ' + book.getUrl() + '#gid=' + sheet.getSheetId());
    body.appendTable([['번호', '학생 응답', '행정 조치', '담당', '상태'], ...pending]);
    report.saveAndClose();
    console.log(url);
  } finally {
    lock.releaseLock();
  }
}
