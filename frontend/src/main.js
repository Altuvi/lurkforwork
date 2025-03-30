import { BACKEND_PORT } from "./config.js";
// A helper you may want to use when uploading new images to the server.
import { fileToDataUrl } from "./helpers.js";

let token = localStorage.getItem("lurkforwork_token");
let currentPage = 1;
let jobIndex = 0;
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
      console.log(data.userId);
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
      console.log(data.userId);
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

document.getElementById("feed-content").addEventListener("click", (e) => {
  if (e.target.matches("#btn-like")) {
    e.preventDefault();
    let target = e.target;
    const jobElement = target.closest("div");
    const jobId = parseInt(jobElement.querySelector("#job-id").innerText);
    // console.log(jobId);

    // trigger a api request (PUT /job/like)
    apiCall("job/like", "PUT", {
      id: jobId,
      turnon: true,
    }).then(
      (data) => {
        console.log("Like added");
      },
      (data) => {
        console.log(data.error);
      }
    );
  }
});

const getLikes = () => {};

document.getElementById("pagination").addEventListener("click", (e) => {
  e.preventDefault();

  let target = e.target;

  if (target.classList.contains("page-link")) {
    let pageNum = target.innerText;

    if (pageNum === "Previous") {
      changePage(currentPage - 1);
    } else if (pageNum === "Next") {
      changePage(currentPage + 1);
    } else {
      changePage(parseInt(pageNum));
    }
  }
});

const changePage = (pageNum) => {
  currentPage = pageNum;
  jobIndex = (currentPage - 1) * 5;

  loadFeed(jobIndex.toString());
  // Update active class
  document
    .querySelectorAll(".page-item")
    .forEach((item) => item.classList.remove("active"));
  document.querySelectorAll(".page-item")[pageNum].classList.add("active");

  // Enable/Disable "Previous" and "Next"
  document
    .getElementById("page-prev")
    .classList.toggle("disabled", currentPage === 1);
  // document
  //   .getElementById("page-next")
  //   .classList.toggle("disabled", currentPage === totalPages);
};

const showPage = (pageName) => {
  const pages = document.querySelectorAll(".page");
  for (const page of pages) {
    page.classList.add("hide");
  }
  document.getElementById(`page-${pageName}`).classList.remove("hide");
  if (pageName === "feed") {
    loadFeed("0");
  }
};

const clearFeed = () => {
  const feed = document.getElementById("feed-content");
  while (feed.firstChild) {
    feed.removeChild(feed.firstChild);
  }
};

const loadFeed = (jobIndex) => {
  console.log(token);
  clearFeed();
  currentPage = Math.floor(parseInt(jobIndex) / 5) + 1;

  apiCall(`job/feed?start=${jobIndex}`, "GET", {}).then((data) => {
    console.log("Data:", data);
    const jobList = document.getElementById("feed-content");
    const jobItem = document.getElementById("job-item-template");

    for (const job of data) {
      // get name of creatorId using GET request
      let creatorName = "";
      apiCall(`user?userId=${job.creatorId}`, "GET", {}).then((data) => {
        // Get name
        // console.log(data.name);
        creatorName = data.name;
      });

      // format date of createdAt
      const postingDate = getJobDate(job.createdAt);

      // format starting date
      const startingDate = new Date(Date.parse(job.start)).toLocaleDateString(
        "en-AU"
      );

      // format like and comments

      const userLikes = [];
      const userComments = [];
      const numLikes = job.likes.length;
      if (numLikes !== 0) {
        for (const like of job.likes) {
          // console.log(like["userName"]);
          userLikes.push(like["userName"]);
        }
      }
      let likesOutput = "";
      userLikes.forEach((user, index) => {
        if (index === userLikes.length - 2) {
          likesOutput += `${user}, and `;
        } else if (index === userLikes.length - 1) {
          likesOutput += user;
        } else {
          likesOutput += `${user}, `;
        }
      });
      const numLikesOutput = `${numLikes} Like${numLikes !== 1 ? "s" : ""}`;
      const numComments = job.comments.length;
      if (numComments !== 0) {
        for (const c of job.comments) {
          userComments.push([c["userName"], c["comment"]]);
        }
      }
      const numCommentsOutput = `${numComments} Comment${
        numComments !== 1 ? "s" : ""
      }`;

      let commentsOutput = "";
      userComments.forEach((c, i) => {
        commentsOutput += `${c[0]}\n${c[1]}${
          i !== userComments.length - 1 ? "\n" : ""
        }`;
      });
      // const commentsOutput = `${userComments.join("\n")}`;

      // Create job item
      const newJobItem = jobItem.cloneNode(true);

      // Update job item content
      newJobItem.querySelector("#job-id").innerText = job.id;
      newJobItem.querySelector("#job-title").innerText = job.title;
      newJobItem.querySelector("#job-posting-date").innerText = postingDate;
      newJobItem.querySelector("#job-creator").innerText = creatorName;
      newJobItem.querySelector("#job-start-date").innerText = startingDate;
      newJobItem.querySelector("#job-description").innerText = job.description;
      newJobItem.querySelector("#job-num-likes").innerText = numLikesOutput;
      newJobItem.querySelector("#job-num-comments").innerText =
        numCommentsOutput;
      newJobItem.querySelector("#job-likes").innerText = likesOutput;
      newJobItem.querySelector("#job-comments").innerText = commentsOutput;

      const jobImage = newJobItem.querySelector("#job-image");
      jobImage.setAttribute("src", job.image);
      jobImage.setAttribute("alt", `${creatorName} logo`);

      // Remove id attribute to prevent duplicates
      newJobItem.removeAttribute("id");

      // Make new job item visible
      newJobItem.style.display = "block";

      jobList.appendChild(newJobItem);
    }

    // document.getElementById("feed-content").innerText = string;
  });
};

const getJobDate = (createdAt) => {
  const jobDate = new Date(Date.parse(createdAt));
  // console.log(jobDate);

  const now = new Date();
  const diffMs = now - jobDate;

  // Convert to hours
  const hours = Math.floor(diffMs / (1000 * 60 * 60));

  if (hours < 24) {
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
