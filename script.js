(() => {
  document.documentElement.classList.add("js");
  const $ = (s, el = document) => el.querySelector(s);
  const book = $("#book"), page = $("#page"), form = $("#book-form"), done = $("#book-done");
  const menu = $("#menu"), menuBtn = $(".menu-btn");
  let opener = null, timer = 0;

  const setMenu = open => {
    menu.classList.toggle("open", open);
    menuBtn.setAttribute("aria-expanded", String(open));
    menuBtn.textContent = open ? "Close" : "Menu";
  };
  menuBtn.addEventListener("click", () => {
    const open = !menu.classList.contains("open");
    setMenu(open);
    if (open) $("button, a", menu).focus(); /* the links come before the button in the page order */
  });
  document.addEventListener("focusin", e => {
    if (menu.classList.contains("open") && !menu.contains(e.target) && e.target !== menuBtn) setMenu(false);
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && menu.classList.contains("open")) { setMenu(false); menuBtn.focus(); }
  });
  document.addEventListener("click", e => {
    if (menu.classList.contains("open") && !menu.contains(e.target) && !menuBtn.contains(e.target)) setMenu(false);
  });

  /* Treatments dropdown */
  const drop = $(".drop"), dropBtn = $(".drop-btn");
  const setDrop = open => { drop.classList.toggle("open", open); dropBtn.setAttribute("aria-expanded", String(open)); };
  const wide = matchMedia("(min-width: 1181px) and (hover: hover)");
  dropBtn.addEventListener("click", e => setDrop(wide.matches && e.detail > 0 ? true : !drop.classList.contains("open")));
  drop.addEventListener("mouseenter", () => wide.matches && setDrop(true));
  drop.addEventListener("mouseleave", () => wide.matches && setDrop(false));
  drop.addEventListener("focusout", e => { if (wide.matches && !drop.contains(e.relatedTarget)) setDrop(false); });
  drop.addEventListener("keydown", e => {
    if (e.key === "Escape" && drop.classList.contains("open")) { e.stopPropagation(); setDrop(false); dropBtn.focus(); }
  });
  document.addEventListener("click", e => { if (!drop.contains(e.target)) setDrop(false); });

  /* The header gets shorter after the first scroll */
  const bar = $(".bar");
  const shrink = () => bar.classList.toggle("small", scrollY > (bar.classList.contains("small") ? 8 : 64));
  addEventListener("scroll", shrink, { passive: true });
  shrink();

  /* Booking: four stages */
  const stages = [...form.querySelectorAll(".stage")];
  const next = $("[type=submit]", form), back = $(".back", form);
  const dayField = $("#f-day"), times = $("#times");
  let at = 0, extra = {};
  const value = n => (form.querySelector('[name="' + n + '"]:checked') || form.querySelector('input[name="' + n + '"]:not([type=radio])') || {}).value || "";
  const pretty = d => new Date(d + "T12:00").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
  const dayError = v => {
    if (!v) return "Choose a preferred day.";
    if (v < dayField.min) return "Choose today or a later day.";
    return new Date(v + "T12:00").getDay() === 0 ? "The clinic is closed on Sunday." : "";
  };
  const drawTimes = () => {
    const v = dayField.value, chosen = value("time");
    if (dayError(v)) { times.innerHTML = "<p>Times appear after you choose a day.</p>"; return; }
    const base = new Date(v + "T12:00").getDay() === 6 ? ["9:00 am", "10:30 am", "12:00 pm", "1:00 pm"] : ["8:30 am", "10:00 am", "11:30 am", "1:30 pm", "3:00 pm", "4:30 pm"];
    const list = extra.slot && extra.time && !base.includes(extra.time) ? [...base, extra.time] : base;
    times.innerHTML = list.map(t => '<label><input type="radio" name="time" value="' + t + '"' + (t === chosen ? " checked" : "") + "><span>" + t + "</span></label>").join("");
  };
  const rules = {
    reason: () => value("reason") ? "" : "Choose what you need.",
    day: () => dayError(dayField.value),
    time: () => dayError(dayField.value) || value("time") ? "" : "Choose a time.",
    name: () => value("name").trim().length >= 2 ? "" : "Enter your full name.",
    phone: () => value("phone").replace(/\D/g, "").length >= 10 && /^[\d\s()+.-]+$/.test(value("phone")) ? "" : "Enter a phone number with area code."
  };
  const targets = { reason: () => $("#reasons input"), day: () => dayField, time: () => $("input", times), name: () => $("#f-name"), phone: () => $("#f-phone") };
  const fields = [["reason"], ["day", "time"], ["name", "phone"], []];
  const check = n => {
    const msg = rules[n]();
    $("#e-" + n).textContent = msg;
    const el = n === "reason" || n === "time" ? null : targets[n]();
    if (el) msg ? el.setAttribute("aria-invalid", "true") : el.removeAttribute("aria-invalid");
    return !msg;
  };
  const rows = () => {
    const list = [["Visit", value("reason")], ["When", pretty(dayField.value) + " at " + value("time")], ["Name", value("name").trim()], ["Phone", value("phone").trim()]];
    if (extra.dentist) list.splice(1, 0, ["Dentist", extra.dentist]);
    if (extra.estimate) list.push(["Estimate", extra.estimate]);
    return list;
  };
  const go = (i, focus) => {
    at = i;
    stages.forEach((s, n) => (s.hidden = n !== i));
    const of = extra.slot ? 3 : 4, n = extra.slot && i > 1 ? i : i + 1;
    $("#progress").textContent = "Step " + n + " of " + of;
    $(".meter span", form).style.width = (n / of) * 100 + "%";
    back.hidden = i === 0;
    next.textContent = i === 3 ? "Confirm request" : "Continue";
    if (i === 1) drawTimes();
    if (i === 3) {
      const dl = $("#summary"); dl.textContent = "";
      rows().forEach(r => {
        const d = document.createElement("div"), t = document.createElement("dt"), v = document.createElement("dd");
        t.textContent = r[0]; v.textContent = r[1]; d.append(t, v); dl.append(d);
      });
    }
    if (focus) $("legend", stages[i]).focus();
  };
  const resetBooking = () => {
    clearTimeout(timer);
    form.reset(); form.hidden = false; done.hidden = true; extra = {};
    form.querySelectorAll("[aria-invalid]").forEach(f => f.removeAttribute("aria-invalid"));
    form.querySelectorAll(".err").forEach(p => (p.textContent = ""));
    next.disabled = false;
    const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    dayField.min = d.toISOString().slice(0, 10);
    go(0);
  };

  const show = (dialog, from) => {
    opener = menu.contains(from) && menu.classList.contains("open") ? menuBtn : drop.contains(from) ? dropBtn : from;
    setDrop(false);
    setMenu(false);
    dialog.showModal();
  };

  document.addEventListener("click", e => {
    const b = e.target.closest("[data-book]"), p = e.target.closest("[data-page]");
    if (b) {
      e.preventDefault(); resetBooking();
      extra.dentist = b.dataset.dentist;
      if (b.hasAttribute("data-estimate")) {
        const n = picks.filter(x => x.checked).length;
        if (n) extra.estimate = $("#total").dataset.total + " for " + n + (n === 1 ? " item" : " items");
      }
      if (b.dataset.day) {
        extra.slot = true;
        extra.time = b.dataset.time;
        dayField.value = b.dataset.day;
        drawTimes();
        const t = form.querySelector('[name="time"][value="' + b.dataset.time + '"]');
        if (t) t.checked = true;
        go(0);
      }
      show(book, b);
      if (b.dataset.book) {
        const r = form.querySelector('[name="reason"][value="' + b.dataset.book + '"]');
        if (r) { r.checked = true; go(1, true); }
      }
    } else if (p) {
      e.preventDefault(); $("#page-title").textContent = p.dataset.page; show(page, p);
    }
  });

  [book, page].forEach(d => {
    d.addEventListener("click", e => { if (e.target === d || e.target.closest("[data-close]")) d.close(); });
    d.addEventListener("close", () => { clearTimeout(timer); if (opener) opener.focus(); });
  });

  dayField.addEventListener("input", () => { drawTimes(); if (dayField.hasAttribute("aria-invalid")) check("day"); });
  form.addEventListener("input", e => {
    const n = e.target.name;
    if (n && $("#e-" + n) && $("#e-" + n).textContent) check(n);
  });
  back.addEventListener("click", () => go(extra.slot && at === 2 ? 0 : at - 1, true));
  form.addEventListener("submit", e => {
    e.preventDefault();
    const bad = fields[at].filter(n => !check(n));
    if (bad.length) { const el = targets[bad[0]](); if (el) el.focus(); return; }
    if (at < 3) { go(extra.slot && at === 0 ? 2 : at + 1, true); return; }
    next.disabled = true; next.textContent = "Sending";
    timer = setTimeout(() => {
      $("#done-text").textContent = value("reason") + ", " + pretty(dayField.value) + " at " + value("time") + ".";
      form.hidden = true; done.hidden = false; done.focus();
    }, 600);
  });

  /* How deep is the damage */
  const fig = $("#fig"), layers = [...document.querySelectorAll(".layers button")];
  const placeTag = k => {
    const label = $('text[data-for="' + k + '"]', fig), box = label.getBBox(), t = $("#tag", fig);
    [["x", box.x - 6], ["y", box.y - 4], ["width", box.width + 12], ["height", box.height + 8]].forEach(a => t.setAttribute(a[0], a[1]));
  };
  const setLayer = k => {
    fig.dataset.layer = k;
    layers.forEach(b => b.setAttribute("aria-pressed", String(b.dataset.k === k)));
    document.querySelectorAll(".finding").forEach(f => (f.hidden = f.dataset.k !== k));
    placeTag(k);
  };
  layers.forEach(b => b.addEventListener("click", () => setLayer(b.dataset.k)));
  setLayer("enamel");
  document.fonts?.ready.then(() => placeTag(fig.dataset.layer));
  addEventListener("resize", () => placeTag(fig.dataset.layer));

  /* Phones: qualifications and later plan items stay folded until asked for */
  const phone = matchMedia("(max-width: 640px)");
  const showAll = $("#show-all"), planRows = [...document.querySelectorAll(".pick label")];
  const fold = open => {
    planRows.forEach((row, i) => row.classList.toggle("later", !open && i >= 5 && !$("input", row).checked));
    const hidden = planRows.filter(r => r.classList.contains("later")).length;
    showAll.setAttribute("aria-expanded", String(open));
    showAll.textContent = open ? "Show fewer fees" : "Show " + hidden + " more fees";
  };
  showAll.hidden = false;
  showAll.addEventListener("click", () => fold(showAll.getAttribute("aria-expanded") !== "true"));
  const adapt = () => {
    fold(false);
    document.querySelectorAll(".quals").forEach(d => (d.open = !phone.matches));
  };
  phone.addEventListener("change", adapt);
  adapt();

  /* Fee estimate */
  const picks = [...document.querySelectorAll(".pick input")];
  const out = $("#total");
  let shown = picks.reduce((s, x) => s + (x.checked ? Number(x.value) : 0), 0), frame = 0;
  const money = n => "$" + Math.round(n).toLocaleString("en-US");
  const total = () => {
    const goal = picks.reduce((s, x) => s + (x.checked ? Number(x.value) : 0), 0), from = shown, t0 = performance.now();
    out.dataset.total = money(goal);
    cancelAnimationFrame(frame);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || document.hidden) { shown = goal; out.textContent = money(goal); return; }
    const tick = t => {
      const k = Math.min(1, Math.max(0, (t - t0) / 400));
      shown = from + (goal - from) * (1 - Math.pow(1 - k, 3));
      out.textContent = money(shown);
      if (k < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  };
  picks.forEach(x => x.addEventListener("change", total));
  total();

  /* How the patient pays */
  document.querySelectorAll('[name="cover"]').forEach(r => r.addEventListener("change", () =>
    document.querySelectorAll("[data-cover]").forEach(p => (p.hidden = p.dataset.cover !== r.value))));

  /* This week, on Miami time */
  const miami = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(new Date()).map(p => [p.type, p.value]));
  const now = Number(miami.hour) * 60 + Number(miami.minute);
  const chairs = { "Dr. Varela": { days: [1, 2, 3, 4], week: ["8:30 am", "10:00 am", "11:30 am", "1:30 pm", "3:00 pm", "4:30 pm"], sat: [] }, "Dr. Ellery": { days: [2, 3, 4, 5, 6], week: ["9:00 am", "10:30 am", "1:00 pm", "2:30 pm", "4:00 pm", "5:00 pm"], sat: ["9:00 am", "10:30 am", "12:00 pm", "1:00 pm"] } };
  const minutes = t => { const [, h, m, p] = t.match(/(\d+):(\d+) (am|pm)/); return (Number(h) % 12 + (p === "pm" ? 12 : 0)) * 60 + Number(m); };
  const days = [...Array(7)].map((_, i) => {
    const d = new Date(Date.UTC(Number(miami.year), Number(miami.month) - 1, Number(miami.day) + i, 12));
    return { d, iso: d.toISOString().slice(0, 10), dow: d.getUTCDay(), today: i === 0 };
  });
  const openTimes = (day, who) => {
    const c = chairs[who];
    if (!c.days.includes(day.dow)) return null;
    return (day.dow === 6 ? c.sat : c.week).filter(t => !day.today || minutes(t) > now + 60);
  };
  const dayName = (day, o) => day.d.toLocaleDateString("en-US", Object.assign({ timeZone: "UTC" }, o));
  const strip = $("#days");
  const pickDay = day => {
    [...strip.children].forEach(b => b.setAttribute("aria-pressed", String(b.dataset.iso === day.iso)));
    document.querySelectorAll(".slots").forEach(box => {
      const who = box.dataset.dentist, list = openTimes(day, who);
      const label = dayName(day, { weekday: "long", month: "long", day: "numeric" });
      box.innerHTML = !list ? "<p>" + who + " is not in on " + dayName(day, { weekday: "long" }) + ". Choose another day.</p>"
        : !list.length ? "<p>No more times today. Choose another day or call.</p>"
        : list.map(t => '<button type="button" class="slot" data-book data-dentist="' + who + '" data-day="' + day.iso + '" data-time="' + t + '" aria-label="' + t + ", " + label + ", " + who + '">' + t + "</button>").join("");
    });
  };
  days.forEach(day => {
    const b = document.createElement("button");
    b.type = "button"; b.dataset.iso = day.iso; b.disabled = day.dow === 0;
    b.innerHTML = "<span>" + (day.today ? "Today" : dayName(day, { weekday: "short" })) + "</span><strong>" + day.d.getUTCDate() + "</strong><span>" + (day.dow === 0 ? "Closed" : dayName(day, { month: "short" })) + "</span>";
    b.addEventListener("click", () => pickDay(day));
    strip.append(b);
  });
  pickDay(days.find(day => Object.keys(chairs).some(w => (openTimes(day, w) || []).length)) || days[1]);

  /* Miami opening status */
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short", hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(new Date()).map(p => [p.type, p.value]));
  const dow = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(parts.weekday);
  const mins = Number(parts.hour) * 60 + Number(parts.minute);
  const span = dow === 0 ? null : dow === 6 ? [540, 840] : [480, 1080];
  const status = $("#status");
  status.textContent = span && mins >= span[0] && mins < span[1] ? "Open now in Miami" : "Closed now in Miami";
  status.hidden = false;

  /* Soft entrance. Content stays visible unless it is still below the screen when the script runs. */
  if ("IntersectionObserver" in window && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const io = new IntersectionObserver(list => list.forEach(x => {
      if (x.isIntersecting || x.boundingClientRect.top < 0) { x.target.classList.remove("pre"); io.unobserve(x.target); }
    }), { rootMargin: "0px 0px -5% 0px" });
    document.querySelectorAll(".reveal").forEach(el => {
      if (el.getBoundingClientRect().top > innerHeight) { el.classList.add("pre"); io.observe(el); }
    });
    document.addEventListener("focusin", e => e.target.closest(".pre")?.classList.remove("pre"));
    addEventListener("beforeprint", () => document.querySelectorAll(".pre").forEach(el => el.classList.remove("pre")));
  }
})();
