/* =========================================================
   마이페이지 스크립트 (mypage.js)  - 로그인 필요
   주소 끝의 #이름으로 탭 전환: #orders #room #wish #reviews #qna #profile
   - 이름, 리뷰, 문의처럼 사용자가 입력한 글은 innerHTML에 넣지 않고
     고정된 틀을 만든 뒤 fill()로 textContent에 넣음
   - 저장된 숫자(금액, 치수)는 Number()로 바꿔서만 사용
   ========================================================= */

document.addEventListener("DOMContentLoaded", () => {
  const user = requireLogin();
  if (!user) return;

  const TABS = { orders: tabOrders, room: tabRoom, wish: tabWish, reviews: tabReviews, qna: tabQna, profile: tabProfile };

  function me() { return getMembers().find(m => m.id === user.id) || { id: user.id, name: user.name }; }

  function renderTop() {
    const m = me();
    const orders = Store.get(KEY.orders, []).filter(o => o.userId === user.id);
    const room = Store.get(KEY.myRoom, null);
    const roomText = room && validSize(Number(room.w)) && validSize(Number(room.d)) ? `${Number(room.w)}×${Number(room.d)}` : "-";
    const top = fill(make(`
      <div>
        <div class="my-hello">
          <span class="avatar big" data-t="initial"></span>
          <div>
            <p class="my-name"><b data-t="name"></b>님, 안녕하세요</p>
            <p class="muted" data-t="info"></p>
          </div>
        </div>
        <ul class="my-stats">
          <li><a href="#orders"><b>${orders.length}</b><span>주문</span></a></li>
          <li><a href="#wish"><b>${getWish().length}</b><span>찜</span></a></li>
          <li><a href="#reviews"><b>${Store.get(KEY.reviews, []).filter(r => r.userId === user.id).length}</b><span>리뷰</span></a></li>
          <li><a href="#room"><b data-t="room"></b><span>내 방 치수</span></a></li>
        </ul>
      </div>`), {
      initial: String(m.name).charAt(0), name: m.name, room: roomText,
      info: `${ROOM_TYPES[m.roomType] ? ROOM_TYPES[m.roomType] + " 거주 · " : ""}가입일 ${m.joined || "-"}`
    });
    document.querySelector("#myTop").replaceChildren(...top.children);
  }

  function show() {
    const tab = TABS[location.hash.slice(1)] ? location.hash.slice(1) : "orders";
    document.querySelectorAll("#myMenu a").forEach(a => a.classList.toggle("on", a.dataset.tab === tab));
    renderTop();
    TABS[tab](document.querySelector("#myBody"), user, me);
  }
  window.addEventListener("hashchange", show);
  show();
});

/* 탭 머리글 + 내용 넣기 */
function setTab(box, headHTML, nodes) {
  box.innerHTML = headHTML;   // 고정된 제목만
  box.append(...nodes);
}

/* 주문 내역 (배송지 정보는 저장하지 않으므로 표시하지 않음) */
function tabOrders(box, user) {
  const orders = Store.get(KEY.orders, []).filter(o => o.userId === user.id);
  if (!orders.length) { setTab(box, `<h2 class="h-sub">주문 내역</h2>`, [empty("아직 주문한 상품이 없어요", "shop.html", "쇼핑하러 가기")]); return; }

  const cards = orders.map(o => {
    const rows = (o.items || []).map(i => {
      const p = getProduct(i.id);
      if (!p) return "";
      const qty = Number(i.qty) || 0, price = Number(i.price) || 0;
      return `<li>
        <a href="detail.html?id=${p.id}" class="ct-thumb">${productThumb(p)}</a>
        <div class="ct-info"><a href="detail.html?id=${p.id}" class="ct-name">${escapeHTML(p.name)}</a><p class="muted">${dimText(p)} · ${qty}개</p></div>
        <div class="mo-act"><b>${formatPrice(price * qty)}</b><a href="review_write.html?product=${p.id}" class="btn btn-line btn-xs">리뷰 쓰기</a></div>
      </li>`;
    }).join("");
    const ship = Number(o.ship) || 0;
    return fill(make(`
      <article class="my-order">
        <div class="mo-head"><p><b data-t="date"></b> · 주문 번호 <span data-t="no"></span></p><span class="state done" data-t="status"></span></div>
        <ul class="od-items">${rows}</ul>
        <p class="mo-foot"><span data-t="pay"></span> · 배송비 ${ship ? formatPrice(ship) : "무료"} · 총 <b>${formatPrice(Number(o.total) || 0)}</b></p>
      </article>`), { date: o.date, no: o.no, status: o.status, pay: o.pay });
  });
  setTab(box, `<h2 class="h-sub">주문 내역</h2>`, cards);
}

/* 내 방 치수 */
function tabRoom(box) {
  const room = Store.get(KEY.myRoom, {}) || {};
  box.innerHTML = `
    <h2 class="h-sub">내 방 치수</h2>
    <p class="muted">저장해 두면 메인, 핏 체크, 샵 필터, 상품 상세에 자동으로 채워져요. 이사하면 새 방 치수로 바꿔 주세요.</p>
    <form id="roomForm" class="form-card plain" novalidate>
      <div class="field">
        <span class="label">집 구조</span>
        <div class="radio-row">
          ${Object.keys(ROOM_TYPES).map(k => `<label class="radio"><input type="radio" name="rType" value="${k}"><span>${ROOM_TYPES[k]}</span></label>`).join("")}
        </div>
      </div>
      <div class="field">
        <span class="label">가구 놓을 자리 (가로 × 세로 × 높이)</span>
        <div class="size-in three">
          <div class="unit"><input type="number" id="rW" class="input" placeholder="가로"><i>cm</i></div><span>×</span>
          <div class="unit"><input type="number" id="rD" class="input" placeholder="세로"><i>cm</i></div><span>×</span>
          <div class="unit"><input type="number" id="rH" class="input" placeholder="높이(선택)"><i>cm</i></div>
        </div>
      </div>
      <div class="form-btns left">
        <button type="submit" class="btn btn-oak">저장하기</button>
        <a href="fitcheck.html" class="btn btn-line" id="rGo">이 치수로 핏 체크</a>
      </div>
    </form>`;
  // 저장된 값은 .value와 .checked로 넣음
  if (validSize(Number(room.w))) box.querySelector("#rW").value = Number(room.w);
  if (validSize(Number(room.d))) box.querySelector("#rD").value = Number(room.d);
  if (validSize(Number(room.h))) box.querySelector("#rH").value = Number(room.h);
  box.querySelectorAll("input[name=rType]").forEach(r => (r.checked = r.value === room.type));

  box.querySelector("#roomForm").addEventListener("submit", e => {
    e.preventDefault();
    const w = Number(box.querySelector("#rW").value), d = Number(box.querySelector("#rD").value);
    const h = Number(box.querySelector("#rH").value);
    if (!validSize(w) || !validSize(d) || (h && !validSize(h))) { showToast("치수는 1~999cm 사이로 입력해 주세요."); return; }
    const type = (box.querySelector("input[name=rType]:checked") || {}).value || "";
    Store.set(KEY.myRoom, { w, d, h: h || "", type });
    showToast("내 방 치수를 저장했어요.");
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });
}

/* 찜 목록 (상품 데이터만 표시) */
function tabWish(box) {
  const items = getWish().map(getProduct).filter(Boolean);
  box.innerHTML = `<h2 class="h-sub">찜 목록</h2>` + (items.length
    ? `<div class="card-grid g3">${items.map(p => productCard(p).replace("</article>",
        `<button type="button" class="wish-x" data-unwish="${p.id}" aria-label="찜 빼기">♥</button></article>`)).join("")}</div>`
    : "");
  if (!items.length) box.append(empty("찜한 가구가 없어요. 상품 상세에서 ♥를 눌러 보세요.", "shop.html", "상품 보러 가기"));
  box.querySelectorAll("[data-unwish]").forEach(b => b.addEventListener("click", () => {
    toggleWish(b.dataset.unwish);
    showToast("찜 목록에서 뺐어요.");
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  }));
}

/* 내 리뷰 */
function tabReviews(box, user) {
  const mine = Store.get(KEY.reviews, []).filter(r => r.userId === user.id);
  if (!mine.length) { setTab(box, `<h2 class="h-sub">내 리뷰</h2>`, [empty("아직 쓴 리뷰가 없어요", "review_write.html", "리뷰 쓰기")]); return; }
  const list = make(`<div class="rv-list"></div>`);
  list.append(...mine.map(r => {
    const p = getProduct(r.productId);
    return fill(make(`
      <article class="rv-item">
        <div class="rv-body">
          <div class="rv-top"><span class="stars">${stars(r.rating)}</span>${p ? `<a href="detail.html?id=${p.id}" class="rv-product">${escapeHTML(p.name)}</a>` : ""}</div>
          <p class="rv-text" data-t="text"></p>
          <p class="rv-meta"><span data-t="date"></span> <span class="rv-room" data-t="room"></span>
            <button type="button" class="link-btn danger" data-del="${Number(r.id)}">삭제</button></p>
        </div>
        ${r.img ? `<div class="rv-photo">${reviewPhoto(r)}</div>` : ""}
      </article>`), { text: r.text, date: r.date, room: "내 방 " + reviewRoomText(r), photo: r.img });
  }));
  setTab(box, `<h2 class="h-sub">내 리뷰</h2>`, [list]);
  box.querySelectorAll("[data-del]").forEach(b => b.addEventListener("click", () => {
    Store.set(KEY.reviews, Store.get(KEY.reviews, []).filter(r => String(Number(r.id)) !== b.dataset.del));
    showToast("리뷰를 삭제했어요.");
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  }));
}

/* 1:1 문의 */
function tabQna(box, user) {
  const list = Store.get(KEY.qna, []).filter(q => q.userId === user.id);
  const head = `<div class="h-row"><h2 class="h-sub">1:1 문의</h2><a href="qna.html" class="btn btn-line btn-sm">문의하기</a></div>`;
  if (!list.length) { setTab(box, head, [empty("남긴 문의가 없어요", "qna.html", "문의하기")]); return; }
  const table = make(`<table class="board"><thead><tr><th class="c-tag">유형</th><th>제목</th><th class="c-date">작성일</th><th class="c-tag">상태</th></tr></thead><tbody></tbody></table>`);
  table.querySelector("tbody").append(...list.map(q => fill(make(`
    <table><tbody><tr><td class="c-tag" data-t="type"></td><td data-t="title"></td><td class="c-date" data-t="date"></td>
      <td class="c-tag"><span class="state ${q.answer ? "done" : ""}">${q.answer ? "답변 완료" : "답변 대기"}</span></td></tr></tbody></table>`).querySelector("tr"),
    { type: q.type, title: q.title, date: q.date })));
  setTab(box, head, [table]);
}

/* 정보 수정
   - 휴대폰 번호는 받지 않음
   - 이메일은 새로 입력했을 때만 해시값으로 바꿔 저장 (원래 주소는 저장돼 있지 않아서 보여줄 수 없음)
   - 비밀번호는 지금 비밀번호를 해시해서 비교한 뒤 새 해시로 저장 */
function tabProfile(box, user, me) {
  const m = me();
  box.innerHTML = `
    <h2 class="h-sub">정보 수정</h2>
    <form id="pfForm" class="form-card plain" novalidate>
      <div class="field"><span class="label">아이디</span><input class="input" id="pfId" disabled></div>
      <div class="field"><label class="label" for="pfName">이름</label><input id="pfName" class="input" maxlength="10"></div>
      <div class="field">
        <label class="label" for="pfEmail">이메일 바꾸기 <small>바꿀 때만 입력하세요</small></label>
        <input id="pfEmail" class="input" placeholder="새 이메일 주소">
        <p class="muted small">이메일은 아이디·비밀번호 찾기 확인용으로 해시값만 저장해서, 지금 주소는 보여 드릴 수 없어요.</p>
      </div>
      <div class="opt-box">
        <p class="opt-title">비밀번호 바꾸기 <small>바꿀 때만 입력하세요</small></p>
        <div class="field"><input type="password" id="pfOld" class="input" placeholder="지금 비밀번호"></div>
        <div class="field-row">
          <div class="field"><input type="password" id="pfNew" class="input" placeholder="새 비밀번호 (영문·숫자·특수문자 8자 이상)"></div>
          <div class="field"><input type="password" id="pfNew2" class="input" placeholder="새 비밀번호 확인"></div>
        </div>
      </div>
      <p class="form-err" id="pfErr"></p>
      <div class="form-btns left"><button type="submit" class="btn btn-oak">저장하기</button></div>
    </form>`;
  // 저장된 값은 .value로 넣음
  box.querySelector("#pfId").value = m.id;
  box.querySelector("#pfName").value = m.name || "";

  box.querySelector("#pfForm").addEventListener("submit", e => {
    e.preventDefault();
    const $ = s => box.querySelector(s);
    const err = $("#pfErr");
    const name = $("#pfName").value.trim(), email = $("#pfEmail").value.trim().toLowerCase();
    const oldPw = $("#pfOld").value, newPw = $("#pfNew").value;
    let msg = "";
    if (name.length < 2) msg = "이름을 2자 이상 입력해 주세요.";
    else if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) msg = "이메일 형식을 확인해 주세요.";
    else if (newPw || oldPw) {
      if (hashWith(m.salt, oldPw) !== m.pwHash) msg = "지금 비밀번호가 맞지 않아요.";
      else if (!/^(?=.*[A-Za-z])(?=.*\d)(?=.*[^A-Za-z\d]).{8,}$/.test(newPw)) msg = "새 비밀번호를 규칙에 맞게 입력해 주세요.";
      else if (newPw !== $("#pfNew2").value) msg = "새 비밀번호 확인이 달라요.";
    }
    err.textContent = msg;
    if (msg) return;

    const members = getMembers();
    const target = members.find(x => x.id === user.id);
    target.name = name;
    if (email) target.emailHash = hashWith(target.salt, email);
    if (newPw) target.pwHash = hashWith(target.salt, newPw);
    saveMembers(members);
    Store.set(KEY.user, { id: user.id, name });
    renderHeader();
    showToast("회원 정보를 저장했어요.");
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });
}

/* 빈 화면 (고정 문구만) */
function empty(text, href, label) {
  return make(`<div class="empty"><p class="empty-title">${text}</p><a href="${href}" class="btn btn-line btn-sm">${label}</a></div>`);
}
