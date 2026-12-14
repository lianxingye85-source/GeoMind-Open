/* Keep learner-entered labels and answers as text when spreadsheets import a file. */
(() => {
  'use strict';
  function text(value) {
    const raw = String(value ?? '');
    return /^[\s\uFEFF]*[=+@＝＋－＠-]/u.test(raw) ? "'" + raw : raw;
  }
  function csvCell(value) {
    return '"' + text(value).replace(/"/g, '""') + '"';
  }
  window.GeoMindSpreadsheet = Object.freeze({text, csvCell});
})();

// The teacher table exports the rows currently shown. Use Office Open XML so
// spreadsheet programs do not have to guess how to import a renamed HTML file.
(() => {
  'use strict';
  const office = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const packageBase = 'http://schemas.openxmlformats.org/package/2006/';
  const sheetNS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const mime = 'application/vnd.openxmlformats-officedocument.';
  const xml = value => String(value ?? '')
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ud800-\udfff\ufffe\uffff]/gu, '�')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const relationships = items => '<Relationships xmlns="' + packageBase + 'relationships">' +
    items.map(([kind, path], index) => `<Relationship Id="rId${index + 1}" Type="${office}/${kind}" Target="${path}"/>`).join('') +
    '</Relationships>';

  async function packageFiles(files, relations = []) {
    const zip = window.GeoMindCourseExport77.zip();
    const types = files.map(([path, type]) => `<Override PartName="/${path}" ContentType="${mime}${type}+xml"/>`);
    await zip.add('[Content_Types].xml', `<Types xmlns="${packageBase}content-types">
      <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
      <Default Extension="xml" ContentType="application/xml"/>${types.join('')}</Types>`);
    await zip.add('_rels/.rels', relationships([['officeDocument', files[0][0]]]));
    if (relations.length) await zip.add('xl/_rels/workbook.xml.rels', relationships(relations));
    for (const [path, , contents] of files) await zip.add(path, contents);
    return zip.finish();
  }

  function excel(rows) {
    const lines = [];
    function append(values) {
      const id = lines.length + 1;
      if (id > 1048576) throw Error('超出工作表行数，请使用全班作业 ZIP');
      const cells = values.map((value, i) => {
        const ref = 'ABCDEF'[i] + id;
        // Inline strings are literal, even when a student's text begins with "=".
        const text = xml(value).replace(/_x([0-9a-f]{4})_/gi, '_x005F_x$1_');
        return `<c r="${ref}" s="${id === 1 ? 1 : 0}" t="inlineStr"><is><t xml:space="preserve">${text}</t></is></c>`;
      });
      lines.push(`<row r="${id}">${cells.join('')}</row>`);
    }
    append(['学生账号','课时','步骤','任务','学生回答','记录时间']);
    for (const row of rows) {
      const answer = String(row.answer ?? '');
      const pieces = answer.length > 32000 ? answer.match(/[\s\S]{1,16000}/gu) : [answer];
      for (const [i, part] of pieces.entries()) {
        const task = i ? row.task + '（续 ' + (i + 1) + '）' : row.task;
        append([row.student, row.course, row.step, task, part, row.time]);
      }
    }
    const columns = [21,22,29,34,70,24].map((width, i) =>
      `<col min="${i + 1}" max="${i + 1}" width="${width}" customWidth="1"/>`);
    const sheet = `<worksheet xmlns="${sheetNS}">
      <sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews>
      <cols>${columns.join('')}</cols><sheetData>${lines.join('')}</sheetData>
      <autoFilter ref="A1:F${lines.length}"/></worksheet>`;
    const styles = `<styleSheet xmlns="${sheetNS}">
      <fonts count="2"><font><sz val="11"/><name val="微软雅黑"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="微软雅黑"/></font></fonts>
      <fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>
        <fill><patternFill patternType="solid"><fgColor rgb="FF245445"/></patternFill></fill></fills>
      <borders count="1"><border/></borders>
      <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
      <cellXfs count="2"><xf xfId="0" numFmtId="0" fontId="0" fillId="0" borderId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
        <xf xfId="0" numFmtId="0" fontId="1" fillId="2" borderId="0" applyFill="1" applyFont="1"/></cellXfs>
      <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
    const workbook = `<workbook xmlns="${sheetNS}" xmlns:r="${office}"><sheets><sheet name="本课回答" sheetId="1" r:id="rId1"/></sheets></workbook>`;
    return packageFiles([
      ['xl/workbook.xml', 'spreadsheetml.sheet.main', workbook],
      ['xl/worksheets/sheet1.xml', 'spreadsheetml.worksheet', sheet],
      ['xl/styles.xml', 'spreadsheetml.styles', styles]
    ], [['worksheet', 'worksheets/sheet1.xml'], ['styles', 'styles.xml']]);
  }

  function word(rows) {
    function paragraph(value, size, bold = false) {
      const lines = xml(value).split(/\r\n?|\n/).map(line => `<w:t xml:space="preserve">${line}</w:t>`);
      return `<w:p><w:pPr>${bold ? '<w:keepNext/>' : ''}<w:spacing w:after="140" w:line="340"/></w:pPr>
        <w:r><w:rPr><w:rFonts w:ascii="Calibri" w:eastAsia="微软雅黑"/>${bold ? '<w:b/>' : ''}
        <w:sz w:val="${size}"/></w:rPr>${lines.join('<w:br/>')}</w:r></w:p>`;
    }
    const groups = new Map();
    for (const row of rows) {
      if (!groups.has(row.student)) groups.set(row.student, []);
      groups.get(row.student).push(row);
    }
    const body = [paragraph(rows[0].course + ' · 回答汇总', 36, true)];
    for (const [student, answers] of groups) {
      body.push(paragraph(student, 32, true));
      for (const row of answers) {
        body.push(paragraph(row.step + ' · ' + row.task, 26, true), paragraph(row.answer, 24),
          paragraph('记录时间　' + row.time, 20));
      }
    }
    const documentXML = `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
      <w:body>${body.join('')}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1300" w:right="1250" w:bottom="1300" w:left="1250" w:header="720" w:footer="720" w:gutter="0"/>
      </w:sectPr></w:body></w:document>`;
    return packageFiles([['word/document.xml', 'wordprocessingml.document.main', documentXML]]);
  }
  window.GeoMindOffice = Object.freeze({excel, word});
})();
