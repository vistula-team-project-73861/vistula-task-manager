let config = null;
let editingId = null;

const form = document.getElementById("task-form");
const titleInput = document.getElementById("task-title");
const descriptionInput = document.getElementById("task-description");
const submitButton = document.getElementById("task-submit");
const cancelButton = document.getElementById("task-cancel");
const taskList = document.getElementById("task-list");
const statusMessage = document.getElementById("status-message");

function showStatus(message, isError = false) {
  statusMessage.textContent = message;
  statusMessage.className = isError ? "error" : "ok";
}

async function loadConfig() {
  const response = await fetch("config.json");
  if (!response.ok) {
    throw new Error("Could not load config.json");
  }
  config = await response.json();
}

async function api(path, options = {}) {
  const response = await fetch(`${config.supabaseUrl}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: config.supabasePublishableKey,
      "Content-Type": "application/json",
      Prefer: "return=representation",
      ...(options.headers || {})
    }
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Request failed (${response.status}): ${text}`);
  }
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

async function loadTasks() {
  try {
    const tasks = await api(`${config.tableName}?select=*&order=id.asc`);
    renderTasks(tasks);
  } catch (error) {
    showStatus("Could not load tasks. " + error.message, true);
  }
}

function renderTasks(tasks) {
  taskList.innerHTML = "";
  if (tasks.length === 0) {
    const empty = document.createElement("p");
    empty.textContent = "No tasks yet. Add your first task above.";
    taskList.appendChild(empty);
    return;
  }
  tasks.forEach((task) => taskList.appendChild(createTaskElement(task)));
}

function createTaskElement(task) {
  const item = document.createElement("div");
  item.className = "task-item" + (task.completed ? " done" : "");
  item.dataset.id = task.id;

  const title = document.createElement("h3");
  title.className = "task-title";
  title.textContent = task.title;

  const description = document.createElement("p");
  description.className = "task-description";
  description.textContent = task.description || "";

  const status = document.createElement("p");
  status.className = "task-status";
  status.textContent = task.completed ? "Completed" : "Not completed";

  const toggle = document.createElement("button");
  toggle.className = "toggle-task";
  toggle.textContent = task.completed ? "Mark incomplete" : "Mark complete";
  toggle.addEventListener("click", () => toggleTask(task));

  const edit = document.createElement("button");
  edit.className = "edit-task";
  edit.textContent = "Edit";
  edit.addEventListener("click", () => startEdit(task));

  const remove = document.createElement("button");
  remove.className = "delete-task";
  remove.textContent = "Delete";
  remove.addEventListener("click", () => deleteTask(task.id));

  const actions = document.createElement("div");
  actions.className = "task-actions";
  actions.append(toggle, edit, remove);

  item.append(title, description, status, actions);
  return item;
}

function resetForm() {
  editingId = null;
  form.reset();
  submitButton.textContent = "Add task";
  cancelButton.hidden = true;
}

function startEdit(task) {
  editingId = task.id;
  titleInput.value = task.title;
  descriptionInput.value = task.description || "";
  submitButton.textContent = "Save changes";
  cancelButton.hidden = false;
  titleInput.focus();
}

async function toggleTask(task) {
  try {
    await api(`${config.tableName}?id=eq.${task.id}`, {
      method: "PATCH",
      body: JSON.stringify({ completed: !task.completed })
    });
    showStatus("Task updated.");
    await loadTasks();
  } catch (error) {
    showStatus("Could not update the task. " + error.message, true);
  }
}

async function deleteTask(id) {
  try {
    await api(`${config.tableName}?id=eq.${id}`, { method: "DELETE" });
    if (editingId === id) resetForm();
    showStatus("Task deleted.");
    await loadTasks();
  } catch (error) {
    showStatus("Could not delete the task. " + error.message, true);
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const title = titleInput.value.trim();
  const description = descriptionInput.value.trim();
  if (!title) {
    showStatus("Enter a title for the task.", true);
    return;
  }
  try {
    if (editingId === null) {
      await api(config.tableName, {
        method: "POST",
        body: JSON.stringify({ title, description })
      });
      showStatus("Task added.");
    } else {
      await api(`${config.tableName}?id=eq.${editingId}`, {
        method: "PATCH",
        body: JSON.stringify({ title, description })
      });
      showStatus("Task saved.");
    }
    resetForm();
    await loadTasks();
  } catch (error) {
    showStatus("Could not save the task. " + error.message, true);
  }
});

cancelButton.addEventListener("click", resetForm);

(async function init() {
  try {
    await loadConfig();
    await loadTasks();
  } catch (error) {
    showStatus("Could not start the app. " + error.message, true);
  }
})();