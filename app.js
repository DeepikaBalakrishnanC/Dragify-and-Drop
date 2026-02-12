const STORAGE_KEY = "dragify.board.v1";
let draggedItem = null;

const DEFAULT_BOARD = {
  todo: [
    { text: "Design the new hero", priority: "normal" },
    { text: "Finalize onboarding flow", priority: "high" },
    { text: "Review microcopy", priority: "low" }
  ],
  progress: [
    { text: "Build draggable cards", priority: "high" },
    { text: "Add persistence layer", priority: "normal" }
  ],
  done: [
    { text: "Ship initial concept", priority: "normal" },
    { text: "QA the drop zones", priority: "low" }
  ]
};

function createItem(text, priority) {
  const item = document.createElement("div");
  item.className = "item";
  item.draggable = true;
  item.dataset.priority = priority;

  const content = document.createElement("div");
  content.className = "item-content";

  const textEl = document.createElement("span");
  textEl.className = "item-text";
  textEl.textContent = text;

  const tag = document.createElement("span");
  tag.className = `tag tag-${priority}`;
  tag.textContent = priority;

  const del = document.createElement("button");
  del.className = "delete-btn";
  del.title = "Delete";
  del.textContent = "×";

  content.append(textEl, tag);
  item.append(content, del);

  wireDraggable(item);
  wireDelete(item, del);
  wireInlineEdit(item, textEl);

  return item;
}

function wireDraggable(item) {
  item.addEventListener("dragstart", (e) => {
    draggedItem = item;
    item.classList.add("dragging");
    e.dataTransfer.setData("text/plain", "");
    e.dataTransfer.effectAllowed = "move";
  });

  item.addEventListener("dragend", () => {
    draggedItem = null;
    item.classList.remove("dragging");
    document.querySelectorAll(".items").forEach((wrap) => wrap.classList.remove("drag-over"));
    saveBoard();
    updateCounts();
  });
}

function wireDelete(item, button) {
  button.addEventListener("click", (e) => {
    e.stopPropagation();
    item.remove();
    saveBoard();
    updateCounts();
  });
}

function wireInlineEdit(item, textEl) {
  textEl.addEventListener("dblclick", () => {
    const input = document.createElement("input");
    input.className = "edit-input";
    input.value = textEl.textContent;
    textEl.replaceWith(input);
    input.focus();

    const finalize = () => {
      const nextText = (input.value || "").trim();
      const span = document.createElement("span");
      span.className = "item-text";
      span.textContent = nextText || "Untitled";
      input.replaceWith(span);
      wireInlineEdit(item, span);
      saveBoard();
      applySearchFilter();
    };

    input.addEventListener("blur", finalize);
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") finalize();
      if (e.key === "Escape") {
        input.value = textEl.textContent;
        finalize();
      }
    });
  });
}

function getDragAfterElement(container, y) {
  const items = [...container.querySelectorAll(".item:not(.dragging)")];
  return items.reduce(
    (closest, child) => {
      const box = child.getBoundingClientRect();
      const offset = y - (box.top + box.height / 2);
      if (offset < 0 && offset > closest.offset) {
        return { offset, element: child };
      }
      return closest;
    },
    { offset: Number.NEGATIVE_INFINITY }
  ).element;
}

function wireDropzones() {
  document.querySelectorAll(".items").forEach((wrapper) => {
    wrapper.addEventListener("dragover", (e) => {
      e.preventDefault();
      wrapper.classList.add("drag-over");
      const afterElement = getDragAfterElement(wrapper, e.clientY);
      if (!draggedItem) return;
      if (afterElement == null) {
        wrapper.appendChild(draggedItem);
      } else {
        wrapper.insertBefore(draggedItem, afterElement);
      }
    });

    wrapper.addEventListener("dragleave", (e) => {
      if (e.target === wrapper) wrapper.classList.remove("drag-over");
    });

    wrapper.addEventListener("drop", () => {
      wrapper.classList.remove("drag-over");
      saveBoard();
      updateCounts();
    });
  });
}

function wireAddBars() {
  document.querySelectorAll(".column").forEach((col) => {
    const input = col.querySelector(".add-bar input");
    const select = col.querySelector(".add-bar select");
    const btn = col.querySelector(".add-bar button");
    const itemsWrap = col.querySelector(".items");

    const addItem = () => {
      const text = (input.value || "").trim();
      if (!text) return;
      const priority = select.value;
      const item = createItem(text, priority);
      itemsWrap.appendChild(item);
      input.value = "";
      saveBoard();
      updateCounts();
      applySearchFilter();
    };

    btn.addEventListener("click", addItem);
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") addItem();
    });
  });
}

function updateCounts() {
  const total = document.querySelectorAll(".item").length;
  const done = document.querySelectorAll('[data-col="done"] .item').length;
  document.getElementById("totalCount").textContent = total;
  document.getElementById("doneCount").textContent = done;

  document.querySelectorAll(".column").forEach((col) => {
    const count = col.querySelectorAll(".item").length;
    const pill = col.querySelector("[data-count]");
    if (pill) pill.textContent = count;
  });
}

function applySearchFilter() {
  const term = (document.getElementById("searchInput").value || "").toLowerCase();
  document.querySelectorAll(".item").forEach((item) => {
    const text = item.querySelector(".item-text").textContent.toLowerCase();
    item.classList.toggle("hidden", term && !text.includes(term));
  });
}

function saveBoard() {
  const board = {};
  document.querySelectorAll(".column").forEach((col) => {
    const key = col.dataset.col;
    board[key] = [...col.querySelectorAll(".item")].map((item) => ({
      text: item.querySelector(".item-text").textContent,
      priority: item.dataset.priority || "normal"
    }));
  });
  localStorage.setItem(STORAGE_KEY, JSON.stringify(board));
}

function renderBoard(board) {
  document.querySelectorAll(".column").forEach((col) => {
    const key = col.dataset.col;
    const itemsWrap = col.querySelector(".items");
    itemsWrap.innerHTML = "";
    (board[key] || []).forEach((itemData) => {
      const item = createItem(itemData.text, itemData.priority || "normal");
      itemsWrap.appendChild(item);
    });
  });
}

function loadBoard() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    renderBoard(DEFAULT_BOARD);
    saveBoard();
    return;
  }
  try {
    const data = JSON.parse(raw);
    renderBoard({ ...DEFAULT_BOARD, ...data });
  } catch (err) {
    renderBoard(DEFAULT_BOARD);
  }
}

function wireToolbar() {
  const search = document.getElementById("searchInput");
  const clearDone = document.getElementById("clearDone");
  const reset = document.getElementById("resetBoard");

  search.addEventListener("input", applySearchFilter);

  clearDone.addEventListener("click", () => {
    const doneCol = document.querySelector('[data-col="done"] .items');
    doneCol.innerHTML = "";
    saveBoard();
    updateCounts();
  });

  reset.addEventListener("click", () => {
    localStorage.removeItem(STORAGE_KEY);
    loadBoard();
    updateCounts();
    applySearchFilter();
  });
}

function init() {
  wireDropzones();
  wireAddBars();
  wireToolbar();
  loadBoard();
  updateCounts();
  applySearchFilter();
}

init();
