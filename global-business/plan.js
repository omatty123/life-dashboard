(() => {
  "use strict";

  const plan = window.STUDY_PLAN;
  const byId = id => document.getElementById(id);
  if (!plan || !Array.isArray(plan.weeks) || !plan.weeks.length || !Array.isArray(plan.resources)) {
    byId("data-error").hidden = false;
    return;
  }

  const weeks = plan.weeks;
  const resources = plan.resources;
  const resourceById = new Map(resources.map(resource => [resource.id, resource]));
  const chicagoDate = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit"
  });
  const shortDate = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", month: "short", day: "numeric" });
  const longDate = new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC", weekday: "short", month: "long", day: "numeric", year: "numeric"
  });

  function make(tag, className, value) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (value) element.textContent = value;
    return element;
  }

  function meetingDate(week, format) {
    return format.format(new Date(week.date + "T12:00:00Z"));
  }

  function upcomingWeek() {
    const parts = Object.fromEntries(chicagoDate.formatToParts(new Date()).map(part => [part.type, part.value]));
    const today = [parts.year, parts.month, parts.day].join("-");
    return weeks.find(week => week.date >= today) || weeks[weeks.length - 1];
  }

  function weekHash(week) {
    return "#week-" + week.date;
  }

  function buildWeekList() {
    for (const [index, week] of weeks.entries()) {
      const date = meetingDate(week, shortDate);
      const link = make("a", "week-link");
      link.href = weekHash(week);
      link.dataset.date = week.date;
      const number = make("span", "week-index", String(index + 1).padStart(2, "0"));
      number.setAttribute("aria-hidden", "true");
      const labels = make("span", "week-link-body");
      labels.append(make("span", "week-label", date), make("span", "week-link-title", week.title));
      link.append(number, labels);
      byId("week-list").append(link);

      const option = make("option", "", date + " · " + week.title);
      option.value = week.date;
      byId("week-picker").append(option);
    }
  }

  function referenceItem(resource) {
    const item = make("li", "reference-item");
    const link = make("a", "reference-link");
    link.href = resource.url;
    link.append(make("span", "reference-title", resource.title));
    if (resource.source) link.append(make("span", "reference-source", resource.source));
    if (resource.detail) link.append(make("span", "reference-detail", resource.detail));
    item.append(link);
    return item;
  }

  function pagerLink(week, text, relation) {
    const link = make("a", "", text);
    link.href = weekHash(week);
    link.rel = relation;
    link.setAttribute("aria-label", text + ": " + week.title);
    return link;
  }

  function displayWeek(week) {
    const index = weeks.indexOf(week);
    byId("week-number").textContent = "Week " + (index + 1) + " of " + weeks.length;
    byId("week-date").dateTime = week.date;
    byId("week-date").textContent = meetingDate(week, longDate);
    byId("week-title").textContent = week.title;
    byId("study-steps").replaceChildren();
    for (const [label, value] of [["Read", week.read], ["Do", week.task], ["Bring", week.output]]) {
      const row = make("div", "step");
      row.append(make("dt", "", label), make("dd", "", value));
      byId("study-steps").append(row);
    }
    const weekResources = week.resources.map(id => resourceById.get(id)).filter(Boolean);
    byId("week-resources").replaceChildren(...weekResources.map(referenceItem));
    document.querySelector(".week-sources").hidden = weekResources.length === 0;
    byId("week-picker").value = week.date;
    for (const link of byId("week-list").children) {
      if (link.dataset.date === week.date) link.setAttribute("aria-current", "step");
      else link.removeAttribute("aria-current");
    }
    const pager = byId("week-pager");
    pager.replaceChildren();
    if (index > 0) pager.append(pagerLink(weeks[index - 1], "← Previous week", "prev"));
    if (index < weeks.length - 1) pager.append(pagerLink(weeks[index + 1], "Next week →", "next"));
  }

  function displayShelf() {
    const query = byId("material-search").value.trim().toLocaleLowerCase();
    const matches = resources.filter(resource =>
      [resource.title, resource.source, resource.detail, resource.group].join(" ").toLocaleLowerCase().includes(query)
    );
    const result = matches.length === 1 ? "1 resource" : matches.length + " resources";
    byId("resource-count").textContent = query ? result + " matching your search" : result;
    const shelf = byId("shelf-groups");
    shelf.replaceChildren();
    const groups = new Map();
    for (const resource of matches) {
      const group = resource.group || "Other resources";
      if (!groups.has(group)) {
        const section = make("section", "shelf-group");
        const list = make("ul", "reference-list");
        section.append(make("h3", "", group), list);
        shelf.append(section);
        groups.set(group, list);
      }
      groups.get(group).append(referenceItem(resource));
    }
    if (!matches.length) shelf.append(make("p", "empty-result", "Try a different title, school, or topic."));
  }

  function route(moveFocus) {
    const hash = location.hash;
    const showOutcomes = hash === "#learning-outcomes";
    const onShelf = hash === "#materials" || showOutcomes;
    const week = weeks.find(week => weekHash(week) === hash) || upcomingWeek();
    byId("plan-view").hidden = onShelf;
    byId("shelf-view").hidden = !onShelf;
    byId(onShelf ? "shelf-tab" : "plan-tab").setAttribute("aria-current", "page");
    byId(onShelf ? "plan-tab" : "shelf-tab").removeAttribute("aria-current");
    if (onShelf) displayShelf();
    else displayWeek(week);
    document.title = (onShelf ? "Materials" : week.title) + " · Global Business";
    if (showOutcomes) {
      const outcomes = byId("learning-outcomes");
      outcomes.open = true;
      if (moveFocus) outcomes.querySelector("summary").focus({preventScroll: true});
      outcomes.scrollIntoView({block: "start"});
    } else if (moveFocus) {
      const target = byId(onShelf ? "shelf-heading" : "week-title");
      target.focus({preventScroll: true});
      byId("main-content").scrollIntoView({block: "start"});
    }
  }

  buildWeekList();
  byId("week-picker").addEventListener("change", event => {
    location.hash = "week-" + event.target.value;
  });
  byId("material-search").addEventListener("input", displayShelf);
  document.querySelector(".skip").addEventListener("click", event => {
    event.preventDefault();
    byId("main-content").focus();
  });
  window.addEventListener("hashchange", () => route(true));
  route(false);
})();
