const API_URL = "https://localhost:3001";

let token = localStorage.getItem("token") || "";
let currentTasks = [];

/* REFERENCIAS DEL DOM */

const loginSection = document.getElementById("loginSection");
const dashboardSection = document.getElementById("dashboardSection");

const sessionInfo = document.getElementById("sessionInfo");
const messageBox = document.getElementById("message");
const apiResult = document.getElementById("apiResult");

const usernameInput = document.getElementById("username");
const passwordInput = document.getElementById("password");

const titleInput = document.getElementById("title");
const descInput = document.getElementById("desc");
const searchInput = document.getElementById("search");

const tasksContainer = document.getElementById("tasks");

const taskCount = document.getElementById("taskCount");
const commentCount = document.getElementById("commentCount");
const roleLabel = document.getElementById("roleLabel");

const loginBtn = document.getElementById("loginBtn");
const logoutBtn = document.getElementById("logoutBtn");

const profileBtn = document.getElementById("profileBtn");
const adminBtn = document.getElementById("adminBtn");
const managerBtn = document.getElementById("managerBtn");

const createTaskBtn = document.getElementById("createTaskBtn");
const searchTasksBtn = document.getElementById("searchTasksBtn");
const loadTasksBtn = document.getElementById("loadTasksBtn");

/* EVENTOS */

loginBtn.addEventListener("click", login);
logoutBtn.addEventListener("click", logout);

profileBtn.addEventListener("click", getProfile);
adminBtn.addEventListener("click", getAdmin);
managerBtn.addEventListener("click", getManager);

createTaskBtn.addEventListener("click", createTask);
searchTasksBtn.addEventListener("click", searchTasks);
loadTasksBtn.addEventListener("click", getTasks);

passwordInput.addEventListener("keydown", function (event) {
  if (event.key === "Enter") {
    login();
  }
});

searchInput.addEventListener("keydown", function (event) {
  if (event.key === "Enter") {
    searchTasks();
  }
});

/* INICIALIZACIÓN */

updateUI();

if (token) {
  getTasks();
}

/* MENSAJES */

function showMessage(text, type = "info") {
  messageBox.className = `alert alert-${type}`;
  messageBox.textContent = text;
  messageBox.classList.remove("hidden");
}

function showApiResult(data) {
  apiResult.textContent = JSON.stringify(data, null, 2);
}

/* SANITIZACIÓN */

function sanitizeInput(value) {
  return DOMPurify.sanitize(String(value || "").trim());
}

/* JWT */

function decodeTokenPayload() {
  try {
    if (!token) return null;

    const payloadBase64 = token.split(".")[1];
    const payloadJson = atob(payloadBase64);

    return JSON.parse(payloadJson);
  } catch (error) {
    return null;
  }
}

function getCurrentRole() {
  const payload = decodeTokenPayload();
  return payload ? payload.role : null;
}

/* INTERFAZ */

function updateUI() {
  if (token) {
    loginSection.classList.add("hidden");
    dashboardSection.classList.remove("hidden");

    const payload = decodeTokenPayload();

    if (payload) {
      sessionInfo.textContent = `Usuario: ${payload.username} | Rol: ${payload.role}`;
      roleLabel.textContent = payload.role;
    } else {
      sessionInfo.textContent = "Sesión iniciada";
      roleLabel.textContent = "-";
    }
  } else {
    loginSection.classList.remove("hidden");
    dashboardSection.classList.add("hidden");

    sessionInfo.textContent = "No autenticado";
    roleLabel.textContent = "-";
    taskCount.textContent = "0";
    commentCount.textContent = "0";
  }
}

/* RESPUESTAS */

function parseResponse(response) {
  return response.text().then(function (text) {
    try {
      const data = JSON.parse(text);

      return {
        status: response.status,
        ok: response.ok,
        data
      };
    } catch (error) {
      return {
        status: response.status,
        ok: response.ok,
        data: { message: text }
      };
    }
  });
}

/* LOGIN */

function login() {
  const username = sanitizeInput(usernameInput.value);
  const password = sanitizeInput(passwordInput.value);

  if (username.length < 3) {
    showMessage("El usuario debe tener al menos 3 caracteres.", "danger");
    return;
  }

  if (password.length < 3) {
    showMessage("La contraseña debe tener al menos 3 caracteres.", "danger");
    return;
  }

  fetch(`${API_URL}/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      username,
      password
    })
  })
    .then(parseResponse)
    .then(function (result) {
      if (!result.ok) {
        showApiResult(result.data);
        showMessage("No se pudo iniciar sesión. Revise usuario y contraseña.", "danger");
        return;
      }

      if (!result.data.token) {
        showApiResult(result.data);
        showMessage("El backend no devolvió un token.", "danger");
        return;
      }

      token = result.data.token;

      localStorage.setItem("token", token);

      usernameInput.value = "";
      passwordInput.value = "";

      showMessage("Login exitoso. Token guardado correctamente.", "success");

      showApiResult({
        message: "Login exitoso. Token recibido y almacenado."
      });

      updateUI();
      getTasks();
    })
    .catch(function () {
      showMessage("Error de conexión con el backend.", "danger");
    });
}

/* LOGOUT */

function logout() {
  token = "";

  localStorage.removeItem("token");

  currentTasks = [];
  tasksContainer.replaceChildren();

  showMessage("Sesión cerrada correctamente.", "warning");

  showApiResult({
    message: "Token eliminado del localStorage."
  });

  updateUI();
}

/* FETCH PROTEGIDO */

function protectedFetch(url, options = {}) {
  if (!token) {
    showMessage("Debe iniciar sesión primero.", "danger");
    return Promise.reject(new Error("Token no disponible"));
  }

  const finalOptions = {
    ...options,
    headers: {
      ...(options.headers || {}),
      Authorization: "Bearer " + token
    }
  };

  return fetch(url, finalOptions)
    .then(parseResponse)
    .then(function (result) {
      if (result.status === 401) {
        showMessage("Token inválido o expirado. Inicie sesión nuevamente.", "danger");
      }

      if (result.status === 403) {
        showMessage("Acceso denegado. Su rol no tiene permisos para esta acción.", "danger");
      }

      return result;
    });
}

/* RUTAS PROTEGIDAS */

function getProfile() {
  protectedFetch(`${API_URL}/profile`)
    .then(function (result) {
      showApiResult(result.data);

      if (result.ok) {
        showMessage("Perfil obtenido correctamente.", "success");
      }
    })
    .catch(function () {});
}

function getAdmin() {
  protectedFetch(`${API_URL}/admin`)
    .then(function (result) {
      showApiResult(result.data);

      if (result.ok) {
        showMessage("Endpoint admin autorizado.", "success");
      }
    })
    .catch(function () {});
}

function getManager() {
  protectedFetch(`${API_URL}/manager`)
    .then(function (result) {
      showApiResult(result.data);

      if (result.ok) {
        showMessage("Endpoint manager autorizado.", "success");
      }
    })
    .catch(function () {});
}

/* TAREAS */

function getTasks() {
  protectedFetch(`${API_URL}/tasks`)
    .then(function (result) {
      if (!result.ok) {
        showApiResult(result.data);
        return;
      }

      if (!Array.isArray(result.data)) {
        showApiResult(result.data);
        showMessage("La respuesta no tiene formato de lista.", "danger");
        return;
      }

      currentTasks = result.data;

      renderTasks(currentTasks);
      updateStats();

      showApiResult({
        message: "Tareas cargadas correctamente.",
        total: currentTasks.length
      });
    })
    .catch(function () {});
}

/* ESTADÍSTICAS */

function updateStats() {
  const totalComments = currentTasks.reduce(function (total, task) {
    return total + (task.comments ? task.comments.length : 0);
  }, 0);

  taskCount.textContent = String(currentTasks.length);
  commentCount.textContent = String(totalComments);

  const role = getCurrentRole();
  roleLabel.textContent = role || "-";
}

/* RENDERIZADO */

function renderTasks(tasks) {
  tasksContainer.replaceChildren();

  if (tasks.length === 0) {
    const empty = document.createElement("div");
    empty.className = "text-center text-muted py-4";
    empty.textContent = "No hay tareas para mostrar.";
    tasksContainer.appendChild(empty);
    return;
  }

  tasks.forEach(function (task) {
    const card = document.createElement("article");
    card.className = "task-card";

    const header = document.createElement("div");
    header.className = "d-flex justify-content-between align-items-start gap-3 mb-2";

    const titleBox = document.createElement("div");

    const title = document.createElement("h5");
    title.className = "task-title";
    title.textContent = task.title;

    const owner = document.createElement("span");
    owner.className = "text-muted small";
    owner.textContent = "Owner: " + task.owner;

    titleBox.appendChild(title);
    titleBox.appendChild(owner);

    const taskBadge = document.createElement("span");
    taskBadge.className = "role-badge role-employee";
    taskBadge.textContent = "TASK #" + task.id;

    header.appendChild(titleBox);
    header.appendChild(taskBadge);

    const description = document.createElement("p");
    description.className = "task-description";
    description.textContent = task.description;

    const commentsBox = document.createElement("div");
    commentsBox.className = "comment-box";

    const commentsTitle = document.createElement("p");
    commentsTitle.className = "fw-bold mb-2";
    commentsTitle.textContent = "Comentarios";

    const commentsList = document.createElement("ul");
    commentsList.className = "mb-3";

    if (task.comments && task.comments.length > 0) {
      task.comments.forEach(function (comment) {
        const li = document.createElement("li");
        li.textContent = `${comment.user}: ${comment.comment}`;
        commentsList.appendChild(li);
      });
    } else {
      const li = document.createElement("li");
      li.className = "text-muted";
      li.textContent = "Sin comentarios";
      commentsList.appendChild(li);
    }

    const commentInput = document.createElement("input");
    commentInput.className = "form-control mb-2";
    commentInput.placeholder = "Escribir comentario";
    commentInput.id = "comment-" + task.id;

    const actions = document.createElement("div");
    actions.className = "d-flex flex-wrap gap-2";

    const commentButton = document.createElement("button");
    commentButton.className = "btn btn-primary btn-sm";
    commentButton.textContent = "Comentar";
    commentButton.addEventListener("click", function () {
      addComment(task.id);
    });

    const editButton = document.createElement("button");
    editButton.className = "btn btn-warning btn-sm";
    editButton.textContent = "Editar";
    editButton.addEventListener("click", function () {
      editTask(task);
    });

    const deleteButton = document.createElement("button");
    deleteButton.className = "btn btn-danger btn-sm";
    deleteButton.textContent = "Eliminar";
    deleteButton.addEventListener("click", function () {
      deleteTask(task.id);
    });

    actions.appendChild(commentButton);

    const role = getCurrentRole();

    if (role === "admin" || role === "manager") {
      actions.appendChild(editButton);
    }

    if (role === "admin") {
      actions.appendChild(deleteButton);
    }

    commentsBox.appendChild(commentsTitle);
    commentsBox.appendChild(commentsList);
    commentsBox.appendChild(commentInput);
    commentsBox.appendChild(actions);

    card.appendChild(header);
    card.appendChild(description);
    card.appendChild(commentsBox);

    tasksContainer.appendChild(card);
  });
}

/* CREAR TAREA */

function createTask() {
  const title = sanitizeInput(titleInput.value);
  const description = sanitizeInput(descInput.value);

  if (title.length < 3) {
    showMessage("El título debe tener al menos 3 caracteres.", "danger");
    return;
  }

  if (description.length < 5) {
    showMessage("La descripción debe tener al menos 5 caracteres.", "danger");
    return;
  }

  protectedFetch(`${API_URL}/tasks`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      title,
      description
    })
  })
    .then(function (result) {
      showApiResult(result.data);

      if (!result.ok) {
        return;
      }

      titleInput.value = "";
      descInput.value = "";

      showMessage("Tarea creada correctamente.", "success");
      getTasks();
    })
    .catch(function () {});
}

/* EDITAR TAREA */

function editTask(task) {
  const newTitle = prompt("Nuevo título:", task.title);
  const newDescription = prompt("Nueva descripción:", task.description);

  if (newTitle === null || newDescription === null) {
    return;
  }

  const title = sanitizeInput(newTitle);
  const description = sanitizeInput(newDescription);

  if (title.length < 3) {
    showMessage("El título editado debe tener al menos 3 caracteres.", "danger");
    return;
  }

  if (description.length < 5) {
    showMessage("La descripción editada debe tener al menos 5 caracteres.", "danger");
    return;
  }

  protectedFetch(`${API_URL}/tasks/${task.id}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      title,
      description
    })
  })
    .then(function (result) {
      showApiResult(result.data);

      if (!result.ok) {
        return;
      }

      showMessage("Tarea editada correctamente.", "success");
      getTasks();
    })
    .catch(function () {});
}

/* ELIMINAR TAREA */

function deleteTask(id) {
  const confirmDelete = confirm("¿Seguro que desea eliminar esta tarea?");

  if (!confirmDelete) {
    return;
  }

  protectedFetch(`${API_URL}/tasks/${id}`, {
    method: "DELETE"
  })
    .then(function (result) {
      showApiResult(result.data);

      if (!result.ok) {
        return;
      }

      showMessage("Tarea eliminada correctamente.", "warning");
      getTasks();
    })
    .catch(function () {});
}

/* COMENTARIOS */

function addComment(id) {
  const input = document.getElementById("comment-" + id);

  const comment = sanitizeInput(input.value);

  if (comment.length < 2) {
    showMessage("El comentario debe tener al menos 2 caracteres.", "danger");
    return;
  }

  protectedFetch(`${API_URL}/tasks/${id}/comments`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      comment
    })
  })
    .then(function (result) {
      showApiResult(result.data);

      if (!result.ok) {
        return;
      }

      showMessage("Comentario agregado correctamente.", "success");
      getTasks();
    })
    .catch(function () {});
}

/* BÚSQUEDA */

function searchTasks() {
  const query = sanitizeInput(searchInput.value);

  if (query.length < 1) {
    showMessage("Ingrese un texto para buscar.", "danger");
    return;
  }

  const validPattern = /^[a-zA-Z0-9\s]+$/;

  if (!validPattern.test(query)) {
    showMessage("La búsqueda solo permite letras, números y espacios.", "danger");
    return;
  }

  protectedFetch(`${API_URL}/tasks/search`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      query
    })
  })
    .then(function (result) {
      showApiResult(result.data);

      if (!result.ok) {
        return;
      }

      if (!Array.isArray(result.data)) {
        showMessage("La respuesta de búsqueda no es una lista.", "danger");
        return;
      }

      currentTasks = result.data;

      renderTasks(currentTasks);
      updateStats();

      showMessage("Búsqueda realizada correctamente.", "info");
    })
    .catch(function () {});
}