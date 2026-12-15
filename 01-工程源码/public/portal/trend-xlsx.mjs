import {strToU8, zipSync} from './zip.mjs';

const declaration = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const office = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const spreadsheet = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const drawing = 'http://schemas.openxmlformats.org/drawingml/2006';
const packageNs = 'http://schemas.openxmlformats.org/package/2006';
const chartRows = 14;
const palette = ['30775D', 'A56A21', '355DAC', '8B5875', '537E89'];
const finite = Number.isFinite;
const cleaned = value => String(value ?? '').replace(/[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '');
const xml = value => cleaned(value).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&apos;'}[c]));
const limited = (value, size) => cleaned(String(value).slice(0, size));

function columnName(index) {
  let name = '';
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + (n - 1) % 26) + name;
  return name;
}

function sheetName(value, taken) {
  const base = cleaned(value).replace(/[\\/?*:\[\]]/g, ' ').trim().replace(/^'+|'+$/g, '') || '成绩';
  let candidate = limited(base, 31).replace(/'+$/, '');
  for (let n = 2; taken.has(candidate.toLowerCase()) || candidate.toLowerCase() === 'history'; n++) {
    const suffix = ' (' + n + ')';
    candidate = limited(base, 31 - suffix.length) + suffix;
  }
  taken.add(candidate.toLowerCase());
  return candidate;
}

function relationships(entries) {
  return '<Relationships xmlns="' + packageNs + '/relationships">' + entries.map(([type, target], i) =>
    '<Relationship Id="rId' + (i + 1) + '" Type="' + office + '/' + type + '" Target="' + target + '"/>').join('') + '</Relationships>';
}

const numberFormats = {integer:'0', band:'0.0', decimal:'0.00', count:'General'};
function styleRegistry() {
  const formats = new Map();
  return {
    index(format, stripe) {
      const code = numberFormats[format] ?? format;
      if (!code || code === 'General') return stripe ? 5 : 4;
      if (!formats.has(code)) formats.set(code, formats.size);
      return 6 + formats.get(code) * 2 + Number(stripe);
    },
    xml() {
      const font = (size, color, bold = false) => '<font>' + (bold ? '<b/>' : '') + '<sz val="' + size + '"/><color rgb="FF' + color + '"/><name val="Microsoft YaHei"/></font>';
      const fill = color => '<fill><patternFill patternType="solid"><fgColor rgb="FF' + color + '"/><bgColor indexed="64"/></patternFill></fill>';
      const xf = (fontId, fillId, alignment, numFmtId = 0) => '<xf xfId="0" fontId="' + fontId + '" fillId="' + fillId + '" borderId="0" numFmtId="' + numFmtId +
        '" applyFont="1" applyFill="1" applyAlignment="1"' + (numFmtId ? ' applyNumberFormat="1"' : '') + '><alignment vertical="center" ' + alignment + '/></xf>';
      const cellStyles = [xf(0,0,''), xf(1,2,'indent="1"'), xf(2,3,'wrapText="1" indent="1"'), xf(3,4,'wrapText="1"'), xf(0,0,''), xf(0,5,'')];
      for (const i of formats.values()) cellStyles.push(xf(0,0,'',164+i), xf(0,5,'',164+i));
      return '<styleSheet xmlns="' + spreadsheet + '">' +
        (formats.size ? '<numFmts count="' + formats.size + '">' + [...formats].map(([code,i]) => '<numFmt numFmtId="' + (164+i) + '" formatCode="' + xml(code) + '"/>').join('') + '</numFmts>' : '') +
        '<fonts count="4">' + font(10,'253D34') + font(16,'FFFFFF',true) + font(10,'435D51') + font(10,'FFFFFF',true) + '</fonts>' +
        '<fills count="6"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
        ['194535','EAF2EC','31654F','F3F7F4'].map(fill).join('') + '</fills>' +
        '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
        '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
        '<cellXfs count="' + cellStyles.length + '">' + cellStyles.join('') + '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
    }
  };
}

function cell(row, col, value, style) {
  const ref = columnName(col) + row;
  if (finite(value)) return '<c r="' + ref + '" s="' + style + '"><v>' + value + '</v></c>';
  if (value == null || (typeof value === 'number' && !finite(value))) return '<c r="' + ref + '" s="' + style + '"/>';
  // Inline strings keep user-entered text literal, even if it looks like a formula.
  const text = limited(value, 32767).replace(/_x([0-9a-f]{4})_/gi, '_x005F_x$1_');
  return '<c r="' + ref + '" s="' + style + '" t="inlineStr"><is><t xml:space="preserve">' + xml(text) + '</t></is></c>';
}

function visibleCharts(sheet) {
  return (sheet.charts || []).flatMap(chart => {
    const start = Math.max(0, Math.trunc(chart.start ?? 0)), end = Math.min(sheet.rows.length - 1, Math.trunc(chart.end ?? (sheet.rows.length - 1)));
    if (!Number.isInteger(chart.categories) || !sheet.columns[chart.categories] || start > end) return [];
    const rows = sheet.rows.slice(start, end + 1);
    const series = chart.series.filter(s => Number.isInteger(s.column) && sheet.columns[s.column]);
    return series.some(s => rows.some(r => finite(r[s.column]))) ? [{...chart, start, end, series, rows}] : [];
  });
}

function worksheet(sheet, charts, header, styles) {
  const {columns, rows} = sheet, endCol = columnName(columns.length - 1);
  const body = [
    '<row r="1" ht="30" customHeight="1">' + cell(1,0,sheet.title || sheet.name,1) + '</row>',
    '<row r="2" ht="34" customHeight="1">' + cell(2,0,sheet.subtitle || '',2) + '</row>',
    ...(sheet.summary?['<row r="3" ht="'+Math.max(42,Math.min(90,18*(sheet.summary.split('\n').length+1)))+'" customHeight="1">'+cell(3,0,sheet.summary,2)+'</row>']:[]),
    '<row r="' + header + '" ht="34" customHeight="1">' + columns.map((c,i) => cell(header,i,c.label,3)).join('') + '</row>'
  ];
  rows.forEach((values, i) => {
    const n = header + i + 1;
    body.push('<row r="' + n + '">' + columns.map((c,j) => cell(n,j,values[j], styles.index(finite(values[j]) ? c.format : null, i % 2 === 1))).join('') + '</row>');
  });
  if (!rows.length) body.push('<row r="' + (header+1) + '">' + cell(header+1,0,'暂无符合条件的记录',4) + '</row>');
  const last = header + Math.max(rows.length, 1);
  const frozen = charts.length ? (sheet.summary?3:2) : header;
  const merge = columns.length > 1 ? '<mergeCells count="'+(sheet.summary?3:2)+'"><mergeCell ref="A1:' + endCol + '1"/><mergeCell ref="A2:' + endCol + '2"/>'+(sheet.summary?'<mergeCell ref="A3:'+endCol+'3"/>':'')+'</mergeCells>' : '';
  return '<worksheet xmlns="' + spreadsheet + '" xmlns:r="' + office + '"><sheetPr><tabColor rgb="FF38745D"/>' + (charts.length ? '<pageSetUpPr fitToPage="1"/>' : '') + '</sheetPr><dimension ref="A1:' + endCol + last + '"/>' +
    '<sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="' + frozen + '" topLeftCell="A' + (frozen+1) + '" activePane="bottomLeft" state="frozen"/>' +
    '<selection pane="bottomLeft" activeCell="A' + (frozen+1) + '" sqref="A' + (frozen+1) + '"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="16.5"/>' +
    '<cols>' + columns.map((c,i) => '<col min="' + (i+1) + '" max="' + (i+1) + '" width="' + Math.min(255,Math.max(6,finite(c.width) ? c.width : 20)) + '" customWidth="1"/>').join('') + '</cols>' +
    '<sheetData>' + body.join('') + '</sheetData><autoFilter ref="A' + header + ':' + endCol + (header + rows.length) + '"/>' + merge +
    (charts.length ? '<pageMargins left="0.35" right="0.35" top="0.5" bottom="0.5" header="0.2" footer="0.2"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/><drawing r:id="rId1"/>' : '') + '</worksheet>';
}

function drawings(charts,offset) {
  return '<xdr:wsDr xmlns:xdr="' + drawing + '/spreadsheetDrawing" xmlns:a="' + drawing + '/main" xmlns:r="' + office + '">' +
    charts.map((chart,i) => '<xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>19050</xdr:colOff><xdr:row>' + (2+offset+i*chartRows) +
      '</xdr:row><xdr:rowOff>38100</xdr:rowOff></xdr:from><xdr:ext cx="7924800" cy="2667000"/>' +
      '<xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="' + (i+2) + '" name="图表 ' + (i+1) + '" descr="' + xml(chart.title) +
      '"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm>' +
      '<a:graphic><a:graphicData uri="' + drawing + '/chart"><c:chart xmlns:c="' + drawing + '/chart" r:id="rId' + (i+1) +
      '"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:oneCellAnchor>').join('') + '</xdr:wsDr>';
}

function chartTitle(text, size, bold = false) {
  return '<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="' + size + '"' + (bold ? ' b="1"' : '') +
    '><a:solidFill><a:srgbClr val="244737"/></a:solidFill></a:defRPr></a:pPr><a:r><a:t>' + xml(text) +
    '</a:t></a:r><a:endParaRPr lang="zh-CN"/></a:p></c:rich></c:tx><c:overlay val="0"/></c:title>';
}

function cachedPoints(rows, column, numeric) {
  return '<c:ptCount val="' + rows.length + '"/>' + rows.map((row,i) => {
    const value = row[column];
    if (numeric ? !finite(value) : value == null) return '';
    return '<c:pt idx="' + i + '"><c:v>' + xml(value) + '</c:v></c:pt>';
  }).join('');
}

function lineChart(sheet, chart, header) {
  const {rows} = chart;
  const ref = (col,start,end) => {
    const letter = '$' + columnName(col) + '$';
    const addr = "'" + sheet.name.replaceAll("'", "''") + "'!" + letter + start + (end == null ? '' : ':' + letter + end);
    return '<c:f>' + xml(addr) + '</c:f>';
  };
  const range = col => ref(col,header+1+chart.start,header+1+chart.end);
  const category = '<c:cat><c:strRef>' + range(chart.categories) + '<c:strCache>' + cachedPoints(rows,chart.categories,false) + '</c:strCache></c:strRef></c:cat>';
  const labelStep=Math.ceil(rows.length/8);
  const omittedLabels=labelStep>1?rows.map((_,index)=>index%labelStep!==0&&index!==rows.length-1?'<c:dLbl><c:idx val="'+index+'"/><c:delete val="1"/></c:dLbl>':'').join(''):'';
  const series = chart.series.map((s,i) => {
    const supplied = String(s.color || '').replace(/^#/, '');
    const color = /^[a-f0-9]{6}$/i.test(supplied) ? supplied : palette[i % palette.length];
    const solid = '<a:solidFill><a:srgbClr val="' + color + '"/></a:solidFill>';
    const title = s.label ? '<c:v>' + xml(s.label) + '</c:v>' : '<c:strRef>' + ref(s.column,header) +
      '<c:strCache><c:ptCount val="1"/><c:pt idx="0"><c:v>' + xml(sheet.columns[s.column].label) + '</c:v></c:pt></c:strCache></c:strRef>';
    return '<c:ser><c:idx val="' + i + '"/><c:order val="' + i + '"/><c:tx>' + title + '</c:tx>' +
      '<c:spPr><a:ln w="25400">' + (chart.pointsOnly&&s.labels!==false?'<a:noFill/>':solid+(s.dash?'<a:prstDash val="dash"/>':'')) + '</a:ln></c:spPr>' +
      '<c:marker><c:symbol val="' + (i%2 ? 'diamond' : 'circle') + '"/><c:size val="5"/><c:spPr>' + solid + '<a:ln>' + solid + '</a:ln></c:spPr></c:marker>' +
      (s.labels===false?'':'<c:dLbls>'+omittedLabels+'<c:numFmt formatCode="'+(chart.unit==='分'?'0.0#':'0.##')+'" sourceLinked="0"/><c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="850"><a:solidFill><a:srgbClr val="'+color+'"/></a:solidFill></a:defRPr></a:pPr></a:p></c:txPr><c:dLblPos val="'+(['t','b','r'][i%3])+'"/><c:showLegendKey val="0"/><c:showVal val="1"/><c:showCatName val="0"/><c:showSerName val="0"/></c:dLbls>')+
      category + '<c:val><c:numRef>' + range(s.column) + '<c:numCache><c:formatCode>General</c:formatCode>' + cachedPoints(rows,s.column,true) +
      '</c:numCache></c:numRef></c:val><c:smooth val="0"/></c:ser>';
  }).join('');
  const scale = (finite(chart.max) ? '<c:max val="' + chart.max + '"/>' : '') + (finite(chart.min) ? '<c:min val="' + chart.min + '"/>' : '');
  const skip = Math.max(1,Math.ceil(rows.length/5));
  return '<c:chartSpace xmlns:c="' + drawing + '/chart" xmlns:a="' + drawing + '/main"><c:lang val="zh-CN"/><c:chart>' +
    chartTitle(chart.title,1400,true) + '<c:plotArea><c:layout/><c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>' + series +
    '<c:marker val="1"/><c:smooth val="0"/><c:axId val="10"/><c:axId val="20"/></c:lineChart>' +
    '<c:catAx><c:axId val="10"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="b"/>' +
    '<c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="low"/><c:crossAx val="20"/><c:crosses val="autoZero"/>' +
    '<c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:tickLblSkip val="' + skip + '"/></c:catAx>' +
    '<c:valAx><c:axId val="20"/><c:scaling><c:orientation val="minMax"/>' + scale + '</c:scaling><c:delete val="0"/><c:axPos val="l"/>' +
    '<c:majorGridlines><c:spPr><a:ln w="6350"><a:solidFill><a:srgbClr val="DCE6DF"/></a:solidFill></a:ln></c:spPr></c:majorGridlines>' +
    (chart.unit ? chartTitle(chart.unit,950) : '') + '<c:numFmt formatCode="General" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/>' +
    '<c:crossAx val="10"/><c:crosses val="autoZero"/><c:crossBetween val="between"/></c:valAx></c:plotArea>' +
    '<c:legend><c:legendPos val="b"/><c:layout/><c:overlay val="0"/></c:legend><c:plotVisOnly val="1"/><c:dispBlanksAs val="'+(chart.connectGaps?'span':'gap')+'"/><c:showDLblsOverMax val="0"/></c:chart></c:chartSpace>';
}

export function writeTrendWorkbook(sheets) {
  if (!sheets.length) throw new Error('成绩表至少需要一个工作表。');
  const names = new Set(), files = {}, types = [], workbookLinks = [], sheetsXml = [], styles = styleRegistry();
  const part = (path, value, type) => {
    files[path] = strToU8(declaration + value);
    if (type) types.push('<Override PartName="/' + path + '" ContentType="application/vnd.openxmlformats-officedocument.' + type + '+xml"/>');
  };
  let chartIndex = 0;
  sheets.forEach((input,i) => {
    const sheet = {...input, name:sheetName(input.name,names)}, n = i+1;
    const charts = visibleCharts(sheet), offset=sheet.summary?1:0, header = 3 + offset + charts.length*chartRows;
    if (!sheet.columns.length || sheet.columns.length > 16384 || header + sheet.rows.length > 1048576) throw new Error('数据超出 Excel 工作表的行列范围。');
    part('xl/worksheets/sheet' + n + '.xml', worksheet(sheet,charts,header,styles), 'spreadsheetml.worksheet');
    workbookLinks.push(['worksheet','worksheets/sheet' + n + '.xml']);
    sheetsXml.push('<sheet name="' + xml(sheet.name) + '" sheetId="' + n + '" r:id="rId' + n + '"/>');
    if (charts.length) {
      const links = charts.map(chart => {
        const file = 'chart' + (++chartIndex) + '.xml';
        part('xl/charts/' + file,lineChart(sheet,chart,header),'drawingml.chart');
        return ['chart','../charts/' + file];
      });
      part('xl/drawings/drawing' + n + '.xml',drawings(charts,offset),'drawing');
      part('xl/drawings/_rels/drawing' + n + '.xml.rels',relationships(links));
      part('xl/worksheets/_rels/sheet' + n + '.xml.rels',relationships([['drawing','../drawings/drawing' + n + '.xml']]));
    }
  });
  part('xl/styles.xml',styles.xml(),'spreadsheetml.styles');
  part('xl/workbook.xml','<workbook xmlns="' + spreadsheet + '" xmlns:r="' + office + '"><bookViews><workbookView activeTab="0" firstSheet="0"/></bookViews><sheets>' + sheetsXml.join('') + '</sheets></workbook>','spreadsheetml.sheet.main');
  part('xl/_rels/workbook.xml.rels',relationships([...workbookLinks,['styles','styles.xml']]));
  part('_rels/.rels',relationships([['officeDocument','xl/workbook.xml']]));
  part('[Content_Types].xml','<Types xmlns="' + packageNs + '/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' + types.join('') + '</Types>');
  return zipSync(files,{level:3});
}
