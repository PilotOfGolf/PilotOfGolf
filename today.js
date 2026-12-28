const sheetUrl = "https://docs.google.com/spreadsheets/d/e/2PACX-1vQY38wgZLa7-0pWu2qr60Ga6Smguecsfz22Ue1vVT-M6Q9J4KGzhJJjsFJGsU8snmPEIZjOOo62JqGr/pub?gid=0&single=true&output=csv";
const refreshInterval = 60 * 60 * 1000;
const planElement = document.querySelector("#today-plan");
const statusElement = document.querySelector("#today-status");
const refreshButton = document.querySelector("#today-refresh");
let isRefreshing = false;
let hasLoadedPlan = false;

function parseFirstCsvCell(csv) {
  csv = csv.replace(/^\uFEFF/, "");
  let value = "";
  let quoted = false;
  let cellStarted = false;

  for (let index = 0; index < csv.length; index += 1) {
    const character = csv[index];

    if (quoted) {
      if (character === '"' && csv[index + 1] === '"') {
        value += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        value += character;
      }
    } else if (character === '"' && !cellStarted) {
      quoted = true;
      cellStarted = true;
    } else if (character === "," || character === "\r" || character === "\n") {
      break;
    } else {
      value += character;
      cellStarted = true;
    }
  }

  if (quoted) {
    throw new Error("The published sheet contains an incomplete CSV value.");
  }

  return value.trim();
}

async function refreshPlan() {
  if (isRefreshing) {
    return;
  }

  isRefreshing = true;
  refreshButton.disabled = true;
  statusElement.textContent = "Checking for the latest plan.";

  try {
    const requestUrl = new URL(sheetUrl);
    requestUrl.searchParams.set("_", String(Date.now()));

    const response = await fetch(requestUrl, { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`Google Sheets returned HTTP ${response.status}.`);
    }

    const contentType = response.headers.get("content-type") || "";
    if (!contentType.toLowerCase().includes("text/csv")) {
      throw new Error("Google Sheets did not return CSV. Check that the sheet is published to the web.");
    }

    const plan = parseFirstCsvCell(await response.text());
    planElement.textContent = plan || "No plan is listed yet.";
    hasLoadedPlan = true;

    const checkedAt = new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date());
    statusElement.textContent = `Last checked ${checkedAt}. This page refreshes hourly while open.`;
  } catch (error) {
    console.error("Unable to load today's plan.", error);
    if (!hasLoadedPlan) {
      planElement.textContent = "The current plan could not be loaded.";
    }
    statusElement.textContent = hasLoadedPlan
      ? "Could not refresh. Showing the last plan that loaded successfully."
      : "Could not load the plan. Use Refresh now to try again.";
  } finally {
    planElement.setAttribute("aria-busy", "false");
    refreshButton.disabled = false;
    isRefreshing = false;
  }
}

refreshButton.addEventListener("click", refreshPlan);
refreshPlan();
window.setInterval(refreshPlan, refreshInterval);
