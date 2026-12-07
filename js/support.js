/* =========================================================
   고객센터 스크립트 (support.js)
   - support.html : 최신 공지 한 줄
   - notice.html  : 공지 목록, 제목을 누르면 내용 펼치기 (data-mode="notice")
   - faq.html     : 분류 탭, 검색, 아코디언 (data-mode="faq")
   - qna.html     : 1:1 문의 작성, 내 문의 내역 (data-mode="qna", 로그인 필요)
   ========================================================= */

document.addEventListener("DOMContentLoaded", () => {
  const mode = document.body.dataset.mode;
  if (mode === "notice") initNotice();
  else if (mode === "faq") initFaq();
  else if (mode === "qna") initQna();
  else {
    const n = NOTICES[0];
    document.querySelector("#csNotice").textContent = `[${n.tag}] ${n.title}`;
  }
});

/* ---------- 공지사항 ---------- */
function initNotice() {
  const tbody = document.querySelector("#ntList");
  const list = NOTICES.slice().sort((a, b) => b.top - a.top || b.id - a.id);
  tbody.innerHTML = list.map(n => `
    <tr class="nt-row${n.top ? " top" : ""}" data-id="${n.id}">
      <td class="c-no">${n.top ? '<span class="badge badge-oak">중요</span>' : n.id}</td>
      <td class="c-tag">${n.tag}</td>
      <td class="nt-title"><button type="button">${n.title}</button></td>
      <td class="c-date">${n.date}</td>
    </tr>
    <tr class="nt-body" hidden><td colspan="4"><p>${escapeHTML(n.body).replace(/\n/g, "<br>")}</p></td></tr>`).join("");

  tbody.addEventListener("click", e => {
    const row = e.target.closest(".nt-row");
    if (!row) return;
    const body = row.nextElementSibling;
    body.hidden = !body.hidden;
    row.classList.toggle("open", !body.hidden);
  });
}

/* ---------- 아코디언 공통: 질문을 누르면 답 펼치기 ---------- */
function bindAccordion(box) {
  box.addEventListener("click", e => {
    const q = e.target.closest(".acc-q");
    if (!q) return;
    const li = q.parentElement;
    const open = !li.classList.contains("open");
    box.querySelectorAll(".acc > li.open").forEach(o => o.classList.remove("open"));
    li.classList.toggle("open", open);
  });
}

/* ---------- 자주 묻는 질문 ---------- */
function initFaq() {
  const cats = ["전체"].concat([...new Set(FAQS.map(f => f.cat))]);
  let cat = "전체";
  const chips = document.querySelector("#faqChips");
  const search = document.querySelector("#faqSearch");
  const box = document.querySelector("#faqList");

  chips.innerHTML = cats.map(c => `<button type="button" class="chip${c === cat ? " on" : ""}" data-cat="${c}">${c}</button>`).join("");

  function render() {
    const word = search.value.trim();
    const list = FAQS.filter(f => (cat === "전체" || f.cat === cat) && (!word || (f.q + f.a).includes(word)));
    // 검색어 강조: 글자를 나눠 텍스트 노드와 <mark> 요소로 직접 만듦 (innerHTML 사용 안 함)
    function marked(text) {
      const frag = document.createDocumentFragment();
      if (!word) { frag.append(text); return frag; }
      text.split(word).forEach((part, i) => {
        if (i > 0) { const m = document.createElement("mark"); m.textContent = word; frag.append(m); }
        frag.append(part);
      });
      return frag;
    }
    if (!list.length) {
      const li = make(`<li class="empty"><p class="empty-title"></p></li>`);
      li.firstElementChild.textContent = `'${word}'에 대한 질문이 없어요`;
      box.replaceChildren(li);
      return;
    }
    box.replaceChildren(...list.map(f => {
      const li = make(`
        <li>
          <button type="button" class="acc-q"><span class="acc-cat"></span><span class="acc-mark">Q</span><span class="q"></span></button>
          <div class="acc-a"><span class="acc-mark">A</span><p></p></div>
        </li>`);
      li.querySelector(".acc-cat").textContent = f.cat;
      li.querySelector(".q").append(marked(f.q));
      li.querySelector(".acc-a p").append(marked(f.a));
      return li;
    }));
  }

  chips.addEventListener("click", e => {
    const b = e.target.closest(".chip");
    if (!b) return;
    chips.querySelectorAll(".chip").forEach(c => c.classList.toggle("on", c === b));
    cat = b.dataset.cat;
    render();
  });
  search.addEventListener("input", render);
  bindAccordion(box);
  render();
}

/* ---------- 1:1 문의 ---------- */
function initQna() {
  const user = requireLogin();
  if (!user) return;

  // 내 주문을 관련 주문으로 고를 수 있게
  const orders = Store.get(KEY.orders, []).filter(o => o.userId === user.id);
  orders.forEach(o => {
    const p = getProduct(o.items[0].id);
    const label = `${o.no} · ${p ? p.name : ""}${o.items.length > 1 ? ` 외 ${o.items.length - 1}건` : ""}`;
    document.querySelector("#qOrder").append(new Option(label, o.no));   // Option도 글자로만 넣음
  });

  const body = document.querySelector("#qBody");
  body.addEventListener("input", () => (document.querySelector("#qLen").textContent = body.value.length));

  const box = document.querySelector("#qnaList");
  function render() {
    const mine = Store.get(KEY.qna, []).filter(q => q.userId === user.id);
    if (!mine.length) {
      box.innerHTML = `<li class="empty-small">아직 남긴 문의가 없어요.</li>`;
      return;
    }
    // 문의 제목·내용은 사용자가 쓴 글이라 textContent로 넣음 (줄바꿈은 CSS pre-line으로 표시)
    box.replaceChildren(...mine.map(q => fill(make(`
      <li>
        <button type="button" class="acc-q">
          <span class="state ${q.answer ? "done" : ""}">${q.answer ? "답변 완료" : "답변 대기"}</span>
          <span class="acc-cat" data-t="type"></span><span data-t="title"></span><span class="acc-date" data-t="date"></span>
        </button>
        <div class="acc-a">
          <p class="pre" data-t="body"></p>
          ${q.order ? `<p class="muted" data-t="order"></p>` : ""}
          <p class="muted" data-t="answer"></p>
        </div>
      </li>`), {
      type: q.type, title: q.title, date: q.date, body: q.body,
      order: "관련 주문: " + q.order, answer: q.answer || "평일 하루 안에 답변드릴게요."
    })));
  }
  bindAccordion(box);

  document.querySelector("#qnaForm").addEventListener("submit", e => {
    e.preventDefault();
    const type = document.querySelector("#qType").value;
    const title = document.querySelector("#qTitle").value.trim();
    const err = document.querySelector("#qErr");
    let msg = "";
    if (!type) msg = "문의 유형을 선택해 주세요.";
    else if (!title) msg = "제목을 입력해 주세요.";
    else if (body.value.trim().length < 5) msg = "내용을 5자 이상 적어 주세요.";
    err.textContent = msg;
    if (msg) return;

    const list = Store.get(KEY.qna, []);
    list.unshift({
      id: Date.now(), userId: user.id, type, title, body: body.value.trim(),
      order: document.querySelector("#qOrder").value, mail: document.querySelector("#qMail").checked,
      date: today(), answer: ""
    });
    Store.set(KEY.qna, list);
    e.target.reset();
    document.querySelector("#qLen").textContent = 0;
    showToast("문의가 등록되었어요.");
    render();
  });

  render();
}
