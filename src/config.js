// 網站選項設定（不是人物資料）：醫院、科別、語言、時段、服務方案
export const HOSPITALS = ['北醫附醫', '萬芳醫院', '雙和醫院', '台大醫院', '台北榮總', '馬偕醫院', '三軍總醫院', '長庚醫院（林口）'];
export const DEPTS = ['心臟內科', '新陳代謝科', '骨科', '神經內科', '眼科', '腎臟科', '胸腔內科', '家醫科', '復健科', '腫瘤科', '影像醫學部'];
export const LANGS = ['國語', '台語', '客語', '英語', '日文'];
export const SLOTS = { am: { label: '上午診', time: '09:00' }, pm: { label: '下午診', time: '14:00' }, ev: { label: '夜診', time: '18:30' } };
export const RATE_MIN = 700, RATE_MAX = 1200;

export const PACKAGES = {
  h2: { name: '2 小時陪診', hours: 2, desc: '慢性病回診、拿處方箋', inc: ['醫院大廳會合、協助掛號報到', '候診陪伴、陪同進診間', '協助提問、記錄醫囑', '領藥、確認下次回診'] },
  h3: { name: '3 小時陪診', hours: 3, hot: true, desc: '一般門診＋抽血或簡單檢查', inc: ['2 小時陪診全部內容', '陪同抽血、X 光等簡單檢查', '確認檢查前準備事項'] },
  half: { name: '半天陪診', hours: 4, desc: '門診加多項檢查、跑多個櫃台', inc: ['3 小時陪診全部內容', '多項檢查排程與陪同', '批價、預約下次檢查'] },
  full: { name: '全天陪診', hours: 8, desc: '多科別、大型檢查、術前評估', inc: ['半天陪診全部內容', '跨科別看診陪同', '午餐時段陪伴（餐費另計）'] },
  report: { name: '代取報告', hours: 1.5, desc: '代領報告、影像光碟，拍照回傳', inc: ['代至櫃台領取報告或光碟', '拍照上傳給家屬', '依指示送達或寄出（郵資另計）'] },
};
export const NOT_INCLUDED = ['接送交通', '醫療判斷或建議', '代簽重大醫療同意書', '換藥、抽痰等侵入性照護'];

export const RECORD_FIELDS = [
  ['doctor_summary', '醫師主要判斷'], ['medication', '用藥是否調整'], ['watch_for', '回家需觀察的症狀'],
  ['seek_care_if', '何時需提前就醫'], ['next_visit', '下次回診'], ['test_prep', '檢查前注意事項'],
];

// 聯絡信箱：之後換成正式客服信箱
export const CONTACT_EMAIL = import.meta.env.VITE_CONTACT_EMAIL || '';
