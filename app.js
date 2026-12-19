(() => {
  'use strict';
  const STORAGE_KEY = 'where-parked:last:v1';
  const form = document.querySelector('#parking-form');
  const place = document.querySelector('#place');
  const feedback = document.querySelector('#feedback');
  let record = null;
  let editing = false;

  function validBuilding(value) {
    return typeof value === 'string' && /^(10[1-9]|110|111)$/.test(value);
  }

  function hasBuilding(value) {
    return validBuilding(value.building) && ['12', '34'].includes(value.line);
  }

  function readRecord() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null) return null;
    const value = JSON.parse(raw);
    if (!value || !['B1', 'B2'].includes(value.floor) || typeof value.place !== 'string' || (!value.place.trim() && !hasBuilding(value)) || value.place.length > 100 || ((value.building !== undefined || value.line !== undefined) && !hasBuilding(value)) || typeof value.date !== 'string' || !Number.isFinite(Date.parse(value.date))) {
      throw new Error('Invalid record');
    }
    return value;
  }

  function announce(message, error = false) {
    feedback.textContent = message;
    feedback.classList.toggle('error', error);
  }

  function render() {
    document.querySelector('#empty-state').hidden = !!record;
    document.querySelector('#saved-state').hidden = !record;
    document.querySelector('#record-tag').textContent = record ? '이곳에 주차했어요' : '아직 기록이 없어요';
    if (!record) return;
    document.querySelector('#saved-floor').textContent = record.floor;
    document.querySelector('#saved-place').textContent = hasBuilding(record)
      ? `${record.building}동 · ${record.line === '12' ? '1·2' : '3·4'}라인`
      : record.place;
    document.querySelector('#saved-memo').hidden = !hasBuilding(record) || !record.place;
    document.querySelector('#saved-memo').textContent = hasBuilding(record) ? record.place : '';
    const date = new Date(record.date);
    const dateElement = document.querySelector('#saved-date');
    dateElement.dateTime = record.date;
    dateElement.textContent = new Intl.DateTimeFormat('ko-KR', {
      month: 'long', day: 'numeric', weekday: 'short', year: 'numeric',
      hour: 'numeric', minute: '2-digit', hour12: true,
    }).format(date);
  }

  function finishEditing() {
    editing = false;
    document.querySelector('#form-title').textContent = '지금 주차한 곳 남기기';
    document.querySelector('#save-label').textContent = '이곳에 주차했어요';
    document.querySelector('#cancel-button').hidden = true;
    form.reset();
    place.setCustomValidity('');
  }

  place.addEventListener('input', () => place.setCustomValidity(''));
  form.addEventListener('submit', event => {
    event.preventDefault();
    const location = place.value.trim();
    const fields = new FormData(form);
    if (!validBuilding(fields.get('building')) || !['12', '34'].includes(fields.get('line')) || !['B1', 'B2'].includes(fields.get('floor'))) {
      announce('동·라인·층을 선택해 주세요.', true);
      return;
    }
    const wasEditing = editing;
    const nextRecord = {
      building: fields.get('building'),
      line: fields.get('line'),
      floor: fields.get('floor'),
      place: location,
      date: editing && record ? record.date : new Date().toISOString(),
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextRecord));
    } catch {
      announce('저장하지 못했어요. 브라우저의 저장 공간과 데이터 저장 설정을 확인해 주세요.', true);
      return;
    }
    record = nextRecord;
    render();
    finishEditing();
    announce(wasEditing ? '주차 위치를 수정했어요.' : '기억해 뒀어요. 다음에 열면 이 장소가 보여요.');
    if (form.contains(document.activeElement)) document.activeElement.blur();
    document.querySelector('.parking-card').scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'center' });
  });

  document.querySelector('#edit-button').addEventListener('click', () => {
    if (!record) return;
    editing = true;
    form.elements.building.value = record.building || '';
    form.elements.line.value = record.line || '12';
    form.elements.floor.value = record.floor;
    place.value = record.place;
    document.querySelector('#form-title').textContent = '주차 위치 수정하기';
    document.querySelector('#save-label').textContent = '수정한 위치 저장';
    document.querySelector('#cancel-button').hidden = false;
    announce('주차 날짜는 그대로 유지돼요.');
    place.focus();
  });

  document.querySelector('#cancel-button').addEventListener('click', () => {
    finishEditing();
    announce('');
  });

  try {
    record = readRecord();
  } catch {
    announce('이전 기록을 불러오지 못했어요. 새 주차 장소를 저장해 주세요.', true);
  }
  render();

  window.addEventListener('storage', event => {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    try {
      record = readRecord();
      render();
      finishEditing();
      announce('주차 기록을 새로 불러왔어요.');
    } catch {
      announce('주차 기록을 불러오지 못했어요.', true);
    }
  });

  if ('serviceWorker' in navigator && ['https:', 'http:'].includes(location.protocol)) {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Saving remains available even if offline installation is unavailable.
    });
  }
})();
