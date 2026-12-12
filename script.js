"use strict";

const UNKNOWN = "unknown";
const PASS = "기본 조건 충족";
const FAIL = "조건 미충족";
const REVIEW = "추가 확인 필요";
const yesNo = [["yes", "예"], ["no", "아니요"]];

function question(id, label, help, options = yesNo, expected = "yes", active = () => true) {
  return { id, label, help, options, expected, active };
}

function limit(id, label, threshold, help, active) {
  return question(id, label, help, [
    ["within", threshold + " 이하"], ["over", threshold + " 초과"]
  ], "within", active);
}

function buildPolicies(data) {
  const [rent, job, savings] = data.policies;
  const r = rent.rules;
  const j = job.rules;
  const s = savings.rules;
  const won = amount => new Intl.NumberFormat("ko-KR").format(amount) + "원";
  const birthYear = question("birthYear", "태어난 해는 언제인가요?", "신분증에서 출생연도만 확인하세요.");
  birthYear.options = Array.from({ length: 121 }, (_, offset) => {
    const year = String(data.year - offset);
    return [year, year + "년"];
  });
  birthYear.expected = null;
  birthYear.select = true;
  const yearIn = (value, [min, max]) => Number(value) >= min && Number(value) <= max;
  const needsOriginal = answers => answers.rentException === "no";
  const at = digit => digit.toString().padStart(2, "0");
  const employmentAge = answers => data.year - Number(answers.birthYear);
  const [youngest, oldest] = j.youthAge;
  const [firstMonth, lastMonth] = s.birthMonthRange2026;
  const edgeMonth = answers => [firstMonth.slice(0, 4), lastMonth.slice(0, 4)].includes(answers.birthYear);
  const savingMonth = question("birthMonth", "태어난 달은 언제인가요?", "출생연도가 공고 범위의 시작 또는 끝에 해당해 출생월을 확인합니다.",
    Array.from({ length: 12 }, (_, index) => [at(index + 1), (index + 1) + "월"]), null, edgeMonth);
  const rentExclusions = r.exclusions.map((label, index) => question(
    "rentExclusion" + index, index === 2 ? "별도 계약 예외가 적용되지 않는 다인 전대차에 해당하나요?" : label + "에 해당하나요?",
    [
      "임차는 집을 빌려 쓰는 것을 뜻합니다. 2촌 이내 혈족은 부모·자녀, 형제자매, 조부모·손자녀 등이 해당합니다. 배우자의 혈족도 확인하세요.",
      "임대차계약서에서 공공임대주택 여부를 확인하세요.",
      "전대차는 세입자에게 다시 집을 빌리는 계약입니다. 별도 계약 예외 적용 여부가 불확실하면 주민센터에 확인하세요.",
      "현재 받고 있는 월세 지원이 있는지 지급 내역이나 담당 기관에서 확인하세요.",
      "복지로 또는 주민센터에 과거 지급 횟수를 확인하세요.",
      "과거 사업의 정확한 명칭과 신청 제한 기간을 복지로 또는 주민센터에서 확인하세요."
    ][index], yesNo, "no"
  ));
  const manualJob = (id, type) => question(id,
    type + "의 세부 참여 제한에 해당하지 않는다고 고용센터에서 확인했나요?",
    j.manualReview.join(", ") + "를 고용센터 또는 1350에서 확인하세요.",
    [["yes", "제한 없음으로 확인했어요"], ["no", "참여 제한에 해당한다고 확인했어요"]]);
  const jobCommon = [
    birthYear,
    question("jobAge", "고용센터 기준 청년 연령에 해당하나요?",
      "청년 기준은 " + youngest + "~" + oldest + "세입니다. 해당되는 경우 병역 이행 기간에 따른 최대 " + j.militaryExtensionMaxYears + "년 연장을 고용센터에서 확인하세요.",
      yesNo, "yes", answers => {
        const age = employmentAge(answers);
        return age === youngest || (age > oldest && age <= oldest + j.militaryExtensionMaxYears + 1);
      }),
    question("jobSeeking", "현재 취업을 준비하고 있나요?", "구직 활동이나 취업지원 상담 의사를 기준으로 답하세요.", yesNo, j.jobSeeking ? "yes" : "no")
  ];
  return [
    {
      policy: rent,
      applicationLink: { url: rent.sources[1], label: "서대문구청 공식 모집 안내 보기" },
      target: `2026년 기준 ${r.birthYear.join("~")}년생으로, 부모와 따로 살며 본인 소유 주택 없이 월세로 사는 청년. 청년가구와 적용 대상 원가구의 소득·재산 기준 등을 확인합니다.`,
      terms: [
        ["임차", "계약을 맺고 집을 빌려 쓰는 것을 뜻합니다."],
        ["2촌 이내 혈족", "부모·자녀, 형제자매, 조부모·손자녀 등이 해당합니다. 이 사업은 배우자의 혈족도 포함합니다."],
        ["청년가구와 원가구", "원가구는 청년가구에 부모를 더해 보는 범위입니다. 구체적인 가구원과 공식 소득 평가액은 주민센터에 확인하세요."]
      ],
      groups: [{ title: "", questions: [
        { ...birthYear, expected: value => yearIn(value, r.birthYear) },
        question("separateResidence", "부모와 따로 살고 있나요?", "부모와 실제 거주지가 다른지 확인하세요."),
        question("noHome", "주택, 분양권, 입주권을 모두 보유하지 않았나요?", "소유권이나 분양권 보유 여부가 불확실하면 주민센터에 확인하세요."),
        question("monthlyRent", "월세 계약으로 살고 있나요?", "임대차계약서의 월 임대료를 확인하세요."),
        question("registeredResidence", "월세 주택에 전입신고를 했나요?", "정부24 또는 주민센터에서 주민등록상 주소를 확인하세요."),
        limit("rentYouthIncome", "월세 지원의 청년가구 소득 기준에 해당하나요?", r.youthHouseholdMedianIncomeMax + "%",
          "단순 월급 대신 월세 지원에서 쓰는 청년가구 공식 소득 평가액이 기준 중위소득의 몇 %인지 복지로 또는 주민센터에서 확인하세요."),
        limit("rentYouthAssets", "월세 지원의 청년가구 재산은 어느 범위인가요?", won(r.youthHouseholdAssetsMaxKRW), "주민센터에서 사업 기준 재산가액을 확인하세요."),
        question("rentException", "원가구 심사를 생략할 수 있는 예외에 해당하나요?", r.originalHouseholdException, yesNo, null),
        limit("rentOriginalIncome", "월세 지원의 원가구 소득 기준에 해당하나요?", r.originalHouseholdMedianIncomeMax + "%",
          "부모 등을 포함하는 원가구의 공식 소득 평가액이 기준 중위소득의 몇 %인지 복지로 또는 주민센터에서 확인하세요.", needsOriginal),
        limit("rentOriginalAssets", "월세 지원의 원가구 재산은 어느 범위인가요?", won(r.originalHouseholdAssetsMaxKRW),
          "주민센터에서 원가구 재산가액을 확인하세요.", needsOriginal),
        ...rentExclusions
      ] }]
    },
    {
      policy: job,
      applicationLink: { url: job.sources[3], label: "고용24에서 접수 여부 확인" },
      target: `취업을 준비하는 ${youngest}~${oldest}세 청년. I유형 청년 선발형과 II유형 청년의 기준을 별도로 확인합니다.`,
      terms: [["청년 선발형", "I유형 중 청년이 지원할 수 있는 경로입니다. 기본 조건을 충족해도 선발 여부는 기관에서 결정합니다."]],
      groups: [
        { title: "I유형 청년 선발형", questions: [
          ...jobCommon,
          limit("jobIncome", "I유형의 가구소득 기준에 해당하나요?", j.typeIYouthSelection.householdMedianIncomeMax + "%",
            "국민취업지원제도의 가구 범위와 소득 산정 결과가 기준 중위소득의 몇 %인지 고용센터에 확인하세요."),
          limit("jobAssets", "I유형의 가구재산은 어느 범위인가요?", won(j.typeIYouthSelection.householdAssetsMaxKRW), "고용센터에 I유형 기준 재산가액을 확인하세요."),
          manualJob("jobManualI", "I유형")
        ] },
        { title: "II유형 청년", questions: [...jobCommon, manualJob("jobManualII", "II유형")] }
      ],
      ageConfirmed: answers => {
        const age = employmentAge(answers);
        return age > youngest && age <= oldest;
      },
      checkAge: answers => {
        if (!answers.birthYear || answers.birthYear === UNKNOWN) return null;
        const age = employmentAge(answers);
        return age < youngest || age > oldest + j.militaryExtensionMaxYears + 1
          ? `2026년 청년 연령 범위(${youngest}~${oldest}세, 병역 연장 최대 ${j.militaryExtensionMaxYears}년)를 벗어납니다.` : null;
      }
    },
    {
      policy: savings,
      applicationLink: { url: savings.sources[2], label: "2026년 공식 모집 안내 보기" },
      target: `2026년 공고 출생월 범위(${firstMonth}~${lastMonth})에 해당하고 근로·사업소득과 가구 소득인정액 기준을 충족하는 청년.`,
      terms: [["소득인정액", "복지사업에서 소득과 재산 등을 반영해 계산한 금액입니다. 행정복지센터에서 이 사업 기준으로 확인하세요."]],
      groups: [{ title: "", questions: [
        { ...birthYear, deferPass: edgeMonth, expected: value => yearIn(value, [Number(firstMonth.slice(0, 4)), Number(lastMonth.slice(0, 4))]) },
        { ...savingMonth, expected: (value, answers) => {
          const date = answers.birthYear + "-" + value;
          return date >= firstMonth && date <= lastMonth;
        } },
        question("savingsEarnings", "월 근로·사업소득은 어느 범위인가요?", "급여명세서나 소득 증빙을 바탕으로 행정복지센터에 인정되는 소득을 확인하세요.", [
          ["within", won(s.monthlyEarnedIncomeMinKRW) + " 이상"],
          ["below", won(s.monthlyEarnedIncomeMinKRW) + " 미만"]
        ], "within"),
        limit("savingsIncome", "저축계좌의 가구 소득인정액 기준에 해당하나요?", s.householdRecognizedMedianIncomeMax + "%",
          "행정복지센터에서 저축계좌용 소득인정액이 기준 중위소득의 몇 %인지 확인하세요."),
        question("savingsManual", "유사 사업 참여 이력과 중복 제한을 공식 확인했나요?",
          s.manualReview.join(", ") + "을 행정복지센터 또는 1522-3690에서 확인하세요. 개인별 적용 범위를 이 화면에서 확인하기 어려우면 모르겠어요를 선택하세요.",
          [["yes", "제한 없음으로 확인했어요"], ["no", "가입 제한에 해당한다고 확인했어요"]])
      ] }]
    }
  ];
}

function relevantQuestions(policies, answers, skipFailed = false) {
  const questions = policies.flatMap(item => {
    const results = skipFailed ? evaluate(item, answers) : null;
    return item.groups.flatMap((group, index) => results?.[index].status === FAIL ? [] : group.questions);
  });
  return [...new Map(questions.filter(q => q.active(answers)).map(q => [q.id, q])).values()];
}

function evaluate(item, answers) {
  return item.groups.map(group => {
    const passed = [];
    const failed = [];
    const review = [];
    const ageIssue = item.checkAge?.(answers);
    if (ageIssue) failed.push(ageIssue);
    if (item.ageConfirmed?.(answers)) passed.push("2026년 청년 연령 범위에 해당합니다.");
    for (const q of group.questions.filter(q => q.active(answers))) {
      const value = answers[q.id];
      if (!value || value === UNKNOWN) {
        const label = q.id === "rentException" ? "원가구 심사 예외 및 소득·재산 적용 여부" : q.label;
        review.push({ label, help: q.help, answered: value === UNKNOWN });
        continue;
      }
      const matches = typeof q.expected === "function" ? q.expected(value, answers) : !q.expected || q.expected === value;
      const selected = q.options.find(([key]) => key === value)?.[1];
      if (!matches) {
        const expected = q.options.find(([key]) => key === q.expected)?.[1];
        failed.push(q.label + " 응답 " + selected + (expected ? " · 충족 기준 " + expected : " · 2026년 공고 출생 범위 밖"));
      } else if (q.expected && !q.deferPass?.(answers)) {
        passed.push(q.label + " 응답 " + selected);
      } else if (q.id === "rentException" && value === "yes") {
        passed.push("원가구 예외 해당 · 원가구 소득·재산 심사 미적용");
      }
    }
    return { title: group.title, status: failed.length ? FAIL : review.length ? REVIEW : PASS, passed, failed, review };
  });
}

function searchPolicies(policies, query) {
  const terms = query.trim().toLocaleLowerCase("ko").split(/\s+/);
  const compact = value => value.toLocaleLowerCase("ko").replace(/\s+/g, "");
  return policies.filter(({ policy }) => terms.every(term =>
    [policy.name, policy.category, ...policy.keywords].some(text => compact(text).includes(term))));
}

function startApp(data) {
  const policies = buildPolicies(data);
  const main = document.querySelector("#main");
  const edit = document.querySelector("#edit");
  const reset = document.querySelector("#reset");
  let answers = Object.create(null);
  let prepared = new Set();
  let flow = null;
  let returnTo = null;
  let viewItems = null;

  function escape(value) {
    return String(value).replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
  }

  function show(html, focus = true) {
    main.innerHTML = html;
    main.setAttribute("aria-busy", "false");
    edit.disabled = !Object.keys(answers).length;
    reset.disabled = false;
    if (focus) {
      const heading = main.querySelector("h1") || main;
      heading.setAttribute("tabindex", "-1");
      heading.focus();
    }
  }

  function policyActions(policy) {
    return `<div class="actions">
      <button class="primary" data-action="check" data-id="${policy.id}" aria-label="${escape(policy.name)} 자격 확인">자격 확인</button>
      <button data-action="detail" data-id="${policy.id}" aria-label="${escape(policy.name)} 상세정보">상세정보</button>
    </div>`;
  }

  function cards(items) {
    return `<div class="grid">${items.map(({ policy }) => `<article class="card">
      <span class="badge">${escape(policy.category)}</span>
      <h3>${escape(policy.name)}</h3>
      <p class="muted">${escape(policy.benefit)}</p>
      <p class="muted"><strong>신청 상태</strong> · ${escape(policy.applicationStatus.replace("; ", " · "))}</p>
      ${policyActions(policy)}
    </article>`).join("")}</div>`;
  }

  function home(query = "", focus = true) {
    flow = null;
    viewItems = null;
    const searched = query !== "";
    const hits = searched ? searchPolicies(policies, query) : policies;
    returnTo = () => home(query);
    show(`<section class="hero" aria-labelledby="hero-title">
      <p class="eyebrow">${data.year}년 청년 지원정책</p>
      <h1 id="hero-title">청년 맞춤형 정부 지원정책 내비게이터</h1>
      <p>주거, 취업, 자산 형성 지원을 찾고 내 상황에 해당하는 기본 조건을 확인하세요.</p>
      <form class="search" id="search" autocomplete="off">
        <label for="query">정책 이름 또는 키워드</label>
        <div class="search-row">
          <input type="search" id="query" value="${escape(query)}" placeholder="예: 월세, 취업, 저축" autocomplete="off" aria-describedby="search-error">
          <button type="submit">검색</button>
        </div>
        <p id="search-error" role="status"></p>
      </form>
      <button class="recommend" data-action="recommend">맞춤 정책 찾기</button>
    </section>
    <section class="section" aria-labelledby="catalog-title">
      <h2 id="catalog-title" tabindex="-1">${searched ? "검색 결과 " + hits.length + "건" : "등록 정책"}</h2>
      ${hits.length ? cards(hits) : '<p>등록된 정책 중 검색 결과가 없습니다. 다른 정책은 <a href="https://www.gov.kr">정부24</a>에서 찾아보세요.</p>'}
    </section>
    <p class="note section">${escape(data.notice)}</p>`, focus && !searched);
    if (searched) main.querySelector("#catalog-title").focus();
  }

  function startQuestions(items, back, editing = false, answeredOnly = false) {
    flow = { items, back, editing, answeredOnly, history: [], revisit: [], current: null };
    nextQuestion();
  }

  function nextQuestion() {
    const relevant = relevantQuestions(flow.items, answers, !flow.editing && flow.items.length > 1)
      .filter(q => !flow.answeredOnly || answers[q.id]);
    const next = relevant.find(q => flow.editing
      ? !flow.history.includes(q.id)
      : !answers[q.id] || flow.revisit.includes(q.id));
    if (next) {
      renderQuestion(next, relevant);
    } else {
      flow.back();
    }
  }

  function renderQuestion(q, relevant = relevantQuestions(flow.items, answers)) {
    if (flow.answeredOnly) relevant = relevant.filter(item => answers[item.id]);
    flow.current = q;
    const position = Math.max(1, relevant.findIndex(item => item.id === q.id) + 1);
    const options = [...q.options, [UNKNOWN, "모르겠어요"]];
    const value = answers[q.id] || "";
    const choices = q.select
      ? `<label for="answer" class="muted">출생연도 선택</label>
         <select id="answer" name="answer" autocomplete="off">
         <option value="">선택해 주세요</option>
         ${options.map(([key, label]) => `<option value="${key}" ${key === value ? "selected" : ""}>${escape(label)}</option>`).join("")}</select>`
      : options.map(([key, label]) => `<label class="choice">
         <input type="radio" name="answer" value="${key}" ${key === value ? "checked" : ""}> ${escape(label)}
       </label>`).join("");
    show(`<section class="panel narrow">
      <h1>${flow.editing ? "조건 수정" : flow.items.length > 1 ? "맞춤 정책 찾기" : escape(flow.items[0].policy.name)}</h1>
      <p class="muted">질문 ${position} / ${relevant.length}</p>
      <progress max="${relevant.length}" value="${position}" aria-label="질문 진행"></progress>
      <form id="question" autocomplete="off">
        <fieldset aria-describedby="question-help question-error">
          <legend>${escape(q.label)}</legend>
          ${choices}
        </fieldset>
        <details id="question-help"><summary>확인 방법</summary><p>${escape(q.help)}</p></details>
        <p id="question-error" class="error" role="status"></p>
        <div class="actions">
          <button type="button" data-action="previous" ${!flow.history.length ? "disabled" : ""}>이전</button>
          <button type="submit" class="primary">다음</button>
          ${flow.editing ? '<button type="button" data-action="finish-edit">수정 마치기</button>' : ""}
        </div>
      </form>
    </section>`);
  }

  function resultCard(item, groups, comparison) {
    const { policy } = item;
    return `<article class="panel">
      <h3>${escape(policy.name)}</h3>
      ${groups.map(group => {
        const review = comparison && group.status === FAIL ? group.review.filter(condition => condition.answered) : group.review;
        return `<section class="section">
        ${group.title ? `<h4>${escape(group.title)}</h4>` : ""}
        <span class="badge ${group.status === FAIL ? "fail" : group.status === REVIEW ? "review" : ""}">${group.status}</span>
        <div class="condition-lists">
          <details open><summary>충족 조건 (${group.passed.length})</summary>
            ${group.passed.length ? `<ul>${group.passed.map(reason => `<li>${escape(reason)}</li>`).join("")}</ul>` : "<p>확인된 항목이 없습니다.</p>"}
          </details>
          <details open><summary>미충족 조건 (${group.failed.length})</summary>
            ${group.failed.length ? `<ul>${group.failed.map(reason => `<li>${escape(reason)}</li>`).join("")}</ul>` : "<p>확인된 항목이 없습니다.</p>"}
          </details>
          <details open><summary>추가 확인 필요 조건 (${review.length})</summary>
            ${review.length ? `<ul>${review.map(({ label, help }) => `<li><strong>${escape(label)}</strong><br>${escape(help)}</li>`).join("")}</ul>` : "<p>표시할 항목이 없습니다.</p>"}
          </details>
        </div>
        ${comparison && review.length < group.review.length ? '<p class="muted">필수 조건 미충족으로 답하지 않은 후속 조건은 생략했습니다.</p>' : ""}
      </section>`;
      }).join("")}
      <p class="note section"><strong>신청 상태</strong><br>${escape(policy.applicationStatus.replace("; ", " · "))}</p>
      <p class="muted">${escape(policy.caution)}</p>
      <button data-action="detail" data-id="${policy.id}" aria-label="${escape(policy.name)} 상세정보">상세정보</button>
    </article>`;
  }

  function results(items) {
    flow = null;
    viewItems = items;
    returnTo = () => results(items);
    const comparison = items.length > 1;
    const rows = items.map(item => ({ item, groups: evaluate(item, answers) }));
    const hasPending = relevantQuestions(items, answers, comparison).some(q => !answers[q.id]);
    const section = (status, title) => {
      const matching = rows.map(({ item, groups }) => ({ item, groups: groups.filter(group => group.status === status) }))
        .filter(({ groups }) => groups.length);
      return `<section class="section stack"><h2>${title}</h2>${matching.length
        ? matching.map(({ item, groups }) => resultCard(item, groups, comparison)).join("")
        : "<p>해당 후보가 없습니다.</p>"}</section>`;
    };
    show(`<div class="narrow">
      <h1>${comparison ? "맞춤 정책 비교" : "자격 확인 결과"}</h1>
      <p class="note">${escape(data.notice)}</p>
      ${hasPending ? `<button class="primary" data-action="continue">${comparison ? "남은 추천 조건 확인" : "남은 자격 조건 확인"}</button>` : ""}
      ${comparison ? section(PASS, "기본 조건 충족 후보") + section(REVIEW, "추가 확인 후보") + section(FAIL, "조건 미충족")
        : resultCard(rows[0].item, rows[0].groups)}
    </div>`);
  }

  function details(item, back) {
    const { policy, target, terms, applicationLink } = item;
    const sourceName = url => {
      const domain = new URL(url).hostname;
      const names = {
        "m.bokjiro.go.kr": "복지로", "www.sdm.go.kr": "서대문구청", "youth.seoul.go.kr": "청년몽땅정보통",
        "www.work.go.kr": "고용복지플러스센터", "www.law.go.kr": "국가법령정보센터", "www.work24.go.kr": "고용24",
        "hope.welfareinfo.or.kr": "자산형성포털", "www.korea.kr": "대한민국 정책브리핑", "blog.bokjiro.go.kr": "복지로 공식 블로그"
      };
      return (names[domain] || domain) + (url.includes("/notice/") ? " 공지" : " 안내");
    };
    flow = null;
    viewItems = [item];
    returnTo = () => details(item, back);
    show(`<div class="narrow stack">
      <div><span class="badge">${escape(policy.category)}</span><h1>${escape(policy.name)}</h1>
      <div class="actions"><button data-action="check" data-id="${policy.id}" class="primary">자격 확인</button>
      <button data-action="back">이전 화면</button></div></div>
      <section class="panel"><h2>지원 내용</h2>
        <dl><dt>지원 대상</dt><dd>${escape(target)}</dd><dt>지원 금액 및 기간</dt><dd>${escape(policy.benefit)}</dd></dl>
        <h3>용어 풀이</h3>
        <dl>${terms.map(([word, meaning]) => `<dt>${escape(word)}</dt><dd>${escape(meaning)}</dd>`).join("")}</dl>
      </section>
      <section class="panel"><h2>신청 안내</h2>
        <dl><dt>신청 기간</dt><dd>${escape(policy.period)}</dd>
        <dt>신청 상태</dt><dd>${escape(policy.applicationStatus.replace("; ", " · "))}</dd>
        <dt>신청 방법</dt><dd>${escape(policy.application)}</dd></dl>
        <p class="note">최신 모집 일정과 추가 서류는 공식 공고에서 확인하세요.</p>
        <p><a class="application-link" href="${escape(applicationLink.url)}">${escape(applicationLink.label)}</a></p>
        <h3>준비 서류 체크리스트</h3>
        ${policy.documents.map(({ name, issuer }, index) => {
          const key = policy.id + "-" + index;
          return `<label class="choice"><input type="checkbox" autocomplete="off" data-document="${key}" ${prepared.has(key) ? "checked" : ""}>
          <span><strong>${escape(name)}</strong><br>발급처 ${escape(issuer)}</span></label>`;
        }).join("")}
        <p class="section muted">${escape(policy.caution)}</p>
      </section>
      <section class="panel"><h2>공식 출처</h2>
        <p>스냅샷 확인일 <time datetime="${escape(data.checkedDate)}">${escape(data.checkedDate)}</time></p>
        <ul>${policy.sources.map(url => `<li><a href="${escape(url)}">${escape(sourceName(url))}</a></li>`).join("")}</ul>
      </section>
    </div>`);
    main.querySelector('[data-action="back"]').addEventListener("click", back);
  }

  main.addEventListener("submit", event => {
    event.preventDefault();
    if (event.target.id === "search") {
      const query = main.querySelector("#query").value.trim();
      if (query) home(query);
      else {
        main.querySelector("#search-error").textContent = "검색어를 입력해 주세요.";
        main.querySelector("#query").focus();
      }
    }
    if (event.target.id === "question") {
      const value = new FormData(event.target).get("answer");
      if (!value) {
        main.querySelector("#question-error").textContent = "답변을 선택해 주세요.";
        return;
      }
      saveAnswer(flow.current.id, value);
      flow.history.push(flow.current.id);
      flow.revisit = flow.revisit.filter(id => id !== flow.current.id);
      nextQuestion();
    }
  });
  main.addEventListener("click", event => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const item = policies.find(({ policy }) => policy.id === button.dataset.id);
    switch (button.dataset.action) {
      case "recommend": startQuestions(policies, () => results(policies)); break;
      case "check": startQuestions([item], () => results([item])); break;
      case "continue": {
        const items = viewItems;
        startQuestions(items, () => results(items));
        break;
      }
      case "detail": details(item, returnTo); break;
      case "previous": {
        const prior = flow.history.pop();
        const q = relevantQuestions(flow.items, answers).find(question => question.id === prior);
        if (q) {
          flow.revisit.push(flow.current.id);
          renderQuestion(q);
        }
        break;
      }
      case "finish-edit": {
        const value = new FormData(main.querySelector("#question")).get("answer");
        if (value) saveAnswer(flow.current.id, value);
        flow.back();
        break;
      }
    }
  });
  function saveAnswer(id, value) {
    if (id === "birthYear" && answers[id] !== value) {
      delete answers.birthMonth;
      delete answers.jobAge;
    }
    answers[id] = value;
  }
  main.addEventListener("change", event => {
    const key = event.target.dataset.document;
    if (!key) return;
    if (event.target.checked) prepared.add(key);
    else prepared.delete(key);
  });
  document.querySelector("#home").addEventListener("click", event => {
    event.preventDefault();
    home();
  });
  edit.addEventListener("click", () => {
    if (flow?.editing) return;
    const interrupted = flow;
    const back = interrupted ? () => {
      flow = interrupted;
      nextQuestion();
    } : returnTo;
    const scope = interrupted?.items || viewItems || policies;
    const hasScopedAnswers = relevantQuestions(scope, answers).some(q => answers[q.id]);
    startQuestions(hasScopedAnswers ? scope : policies, back, true, true);
  });
  function clearInputs() {
    answers = Object.create(null);
    prepared = new Set();
    home("", false);
  }
  reset.addEventListener("click", () => {
    clearInputs();
    main.querySelector("h1").focus();
  });
  window.addEventListener("pagehide", clearInputs);
  window.addEventListener("pageshow", event => {
    if (event.persisted) clearInputs();
  });
  home("", false);
}

if (typeof document !== "undefined") {
  fetch("./policies.json")
    .then(response => {
      if (!response.ok) throw new Error("정책 파일 요청 실패");
      return response.json();
    })
    .then(startApp)
    .catch(() => {
      const main = document.querySelector("#main");
      main.textContent = "정책 정보를 불러오지 못했습니다. 페이지를 새로고침하거나 GitHub Pages 주소에서 다시 열어 주세요.";
      main.setAttribute("aria-busy", "false");
    });
}
