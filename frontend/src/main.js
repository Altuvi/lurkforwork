import { BACKEND_PORT } from "./config.js";
// A helper you may want to use when uploading new images to the server.
import { fileToDataUrl } from "./helpers.js";

let token = localStorage.getItem("lurkforwork_token");
const errorPopup = new bootstrap.Modal(document.getElementById("popupError"));

function apiCall(path, method, data) {
  return new Promise((resolve, reject) => {
    fetch(`http://localhost:5005/${path}`, {
      method: method,
      body: method === "GET" ? undefined : JSON.stringify(data),
      headers: {
        "Content-type": "application/json",
        Authorization: token ? `Bearer ${token}` : undefined,
      },
    }).then((response) => {
      response.json().then((data) => {
        if (response.status === 200) {
          resolve(data);
        } else {
          reject(data);
        }
      });
    });
  });
}

document.getElementById("btn-register").addEventListener("click", () => {
  const email = document.getElementById("register-email").value;
  const name = document.getElementById("register-name").value;
  const password = document.getElementById("register-password").value;
  const passwordConfirm = document.getElementById(
    "register-password-confirm"
  ).value;

  if (password !== passwordConfirm) {
    // Show password error popup
    document.getElementById("errorLabel").innerText = "Register Error";
    document.querySelector(".modal-body").innerText = "Passwords do not match";
    errorPopup.show();
    return;
  }

  apiCall("auth/register", "POST", {
    email: email,
    name: name,
    password: password,
  }).then(
    (data) => {
      localStorage.setItem("lurkforwork_token", data.token);
      token = localStorage.getItem("lurkforwork_token");
      showPage("feed");
    },
    // Show register error popup
    (data) => {
      document.getElementById("errorLabel").innerText = "Register Error";
      document.querySelector(".modal-body").innerText = data.error;
      errorPopup.show();
    }
  );
});

document.getElementById("btn-login").addEventListener("click", () => {
  const email = document.getElementById("login-email").value;
  const password = document.getElementById("login-password").value;

  apiCall("auth/login", "POST", {
    email: email,
    password: password,
  }).then(
    (data) => {
      localStorage.setItem("lurkforwork_token", data.token);
      token = localStorage.getItem("lurkforwork_token");
      showPage("feed");
    },
    // Login failed, show popup
    (data) => {
      document.getElementById("errorLabel").innerText = "Login Error";
      document.querySelector(".modal-body").innerText = data.error;
      errorPopup.show();
    }
  );
});

document.getElementById("btn-logout").addEventListener("click", () => {
  localStorage.removeItem("lurkforwork_token");
  token = "";
  showPage("login");
});

const showPage = (pageName) => {
  const pages = document.querySelectorAll(".page");
  for (const page of pages) {
    page.classList.add("hide");
  }
  document.getElementById(`page-${pageName}`).classList.remove("hide");
  if (pageName === "feed") {
    loadFeed();
  }
};

const loadFeed = () => {
  console.log(token);
  apiCall("job/feed?start=0", "GET", {}).then((data) => {
    // data is array of job objects already sorterd in reverse order
    console.log("Data:", data);

    for (job of data) {
      // get name of creatorId using GET request
      let creatorID = job.creatorId;
      apiCall(`user?userId=${creatorID}`, "GET", {}).then((data) => {
        // Get name
        // console.log(data.name);
        let creatorName = data.name;
      });

      // format date of createdAt
      jobDate = getJobDate(job.createdAt);

      // Job content
    }

    // document.getElementById("feed-content").innerText = string;
  });
};

const getJobDate = (createdAt) => {
  const jobDate = new Date(Date.parse(createdAt));
  console.log(jobDate);

  const now = new Date();
  const diffMs = now - jobDate;

  // Convert to hours
  const hours = Math.floor(diffMs / (1000 * 60 * 60));

  if (hours <= 24) {
    // Convert to minutes
    const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    return `${hours} hour${hours !== 1 ? "s" : ""} and ${minutes} minute${
      minutes !== 1 ? "s" : ""
    } ago`;
  } else {
    return jobDate.toLocaleDateString("en-AU");
  }
};

for (const atag of document.querySelectorAll("a")) {
  if (atag.hasAttribute("internal-link")) {
    atag.addEventListener("click", () => {
      const pageName = atag.getAttribute("internal-link");
      showPage(pageName);
    });
  }
}

if (token) {
  showPage("feed");
} else {
  showPage("register");
}
