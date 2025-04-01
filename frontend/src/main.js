import { BACKEND_PORT } from "./config.js";
// A helper you may want to use when uploading new images to the server.
import { fileToDataUrl } from "./helpers.js";

let token = localStorage.getItem("lurkforwork_token");
let jobIndex = 0;
const errorPopup = new bootstrap.Modal(document.getElementById("popupError"));
let loggedInUserId = localStorage.getItem("lurkforwork_userId");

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
      localStorage.setItem("lurkforwork_userId", data.userId);
      loggedInUserId = localStorage.getItem("lurkforwork_userId");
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
      localStorage.setItem("lurkforwork_userId", data.userId);
      loggedInUserId = localStorage.getItem("lurkforwork_userId");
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

const likeJobButton = (e) => {
  if (e.target.matches("#btn-like")) {
    e.preventDefault();
    let target = e.target;
    const jobElement = target.closest("div");
    console.log(jobElement);
    const jobId = jobElement.id;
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
};

// Like button for feed page
document.getElementById("feed-content").addEventListener("click", (e) => {
  likeJobButton(e);
});

// Like button for profile page
document.getElementById("page-profile").addEventListener("click", (e) => {
  likeJobButton(e);
});

document.getElementById("pagination").addEventListener("click", (e) => {
  e.preventDefault();

  let target = e.target;

  if (target.classList.contains("page-link")) {
    let pageNum = target.innerText;
    console.log(jobIndex);
    if (pageNum === "Previous") {
      jobIndex -= 5;
      loadFeed(jobIndex);
    } else if (pageNum === "Next") {
      jobIndex += 5;
      loadFeed(jobIndex);
    }
  }
});

const profileEventListeners = () => {
  document.body.addEventListener("click", (e) => {
    if (e.target.classList.contains("user-link")) {
      e.preventDefault();
      const userId = e.target.getAttribute("user-id");
      console.log(userId);

      apiCall(`user?userId=${userId}`, "GET", {}).then((data) => {
        const userBio = document.getElementById("user-bio");

        // Update user name
        const userNameEl = userBio.querySelector("#profile-user-name");
        userNameEl.innerText = data.name;

        // Update user email (Clear & Repopulate)
        const userEmail = userBio.querySelector("#profile-user-email");
        while (userEmail.firstChild) {
          // Clear children
          userEmail.removeChild(userEmail.firstChild);
        }

        const emailLabel = document.createElement("strong");
        emailLabel.textContent = "Email: ";
        userEmail.appendChild(emailLabel);
        userEmail.appendChild(document.createTextNode(data.email));

        // Update user image
        const userImage = userBio.querySelector("#profile-user-image");
        if (data.image) userImage.src = data.image;

        // Update followers section (Ensuring it's cleared before appending)
        const followersContainer = userBio.querySelector(
          "#profile-user-followers"
        );
        while (followersContainer.firstChild)
          followersContainer.removeChild(followersContainer.firstChild);
        formatFollowers(followersContainer, data.usersWhoWatchMeUserIds);

        // Update job section
        loadJobs(data);

        // Remove existing Edit Profile button if it exists
        const existingButton = document.getElementById("button-edit-profile");
        if (existingButton) {
          existingButton.remove();
        }

        // Check if profile is loggedInUser's profile
        if (userId === loggedInUserId) {
          // Create Edit Profile buttone element
          const editProfileButton = document.createElement("button");
          editProfileButton.id = "button-edit-profile";
          editProfileButton.innerText = "Edit Profile";
          editProfileButton.classList.add("btn", "btn-primary");
          userBio.appendChild(editProfileButton);

          editProfileButton.addEventListener("click", () => {
            console.log("Edit Profile button clicked!");
            // openEditProfileModal(); // Example function (replace with actual behavior)
          });
        }

        // Show profile page
        showPage("profile");
      });
    }
  });
};

const openEditProfileModal = () => {
  //  Create modal
};

const clearJobs = () => {
  const jobList = document.getElementById("user-jobs");
  while (jobList.firstChild) {
    jobList.removeChild(jobList.firstChild);
  }
};

const loadJobs = (userInfo) => {
  clearJobs();

  const userJobs = userInfo.jobs;
  const jobContainer = document.getElementById("user-jobs");
  const jobItem = document.getElementById("job-item-template");

  userJobs.forEach((job) => {
    let newJobItem = createJob(job, userInfo.name);
    jobContainer.appendChild(newJobItem);
  });
};

const createJob = (job, creatorName) => {
  // Create job item
  const jobItem = document.getElementById("job-item-template");
  let newJobItem = jobItem.cloneNode(true);

  // format date of createdAt
  const postingDate = getJobDate(job.createdAt);

  // format starting date
  const startingDate = new Date(Date.parse(job.start)).toLocaleDateString(
    "en-AU"
  );

  // format like and comments

  const numLikes = job.likes.length;
  const numComments = job.comments.length;

  formatLikes(job.likes, newJobItem);

  const numLikesOutput = `${numLikes} Like${numLikes !== 1 ? "s" : ""}`;
  const numCommentsOutput = `${numComments} Comment${
    numComments !== 1 ? "s" : ""
  }`;

  formatComments(job.comments, newJobItem);

  // Update job item content
  newJobItem.id = job.id;
  newJobItem.querySelector("#job-title").innerText = job.title;
  newJobItem.querySelector("#job-posting-date").innerText = postingDate;
  newJobItem.querySelector("#job-creator").innerText = creatorName;
  newJobItem
    .querySelector("#job-creator")
    .setAttribute("user-id", job.creatorId);
  newJobItem.querySelector("#job-start-date").innerText = startingDate;
  newJobItem.querySelector("#job-description").innerText = job.description;
  newJobItem.querySelector("#job-num-likes").innerText = numLikesOutput;
  newJobItem.querySelector("#job-num-comments").innerText = numCommentsOutput;

  // newJobItem.setAttribute("id", job.id);
  newJobItem.id = job.id;

  const jobImage = newJobItem.querySelector("#job-image");
  jobImage.setAttribute("src", job.image);
  jobImage.setAttribute("alt", `${creatorName} logo`);

  // Remove id attribute to prevent duplicates
  // newJobItem.removeAttribute("id");

  // Make new job item visible
  newJobItem.style.display = "block";

  return newJobItem;
};

const formatFollowers = (followersNode, followingUsersArray) => {
  if (followingUsersArray.length === 0) {
    followersNode.innerText = "0 followers";
    followersNode.classList.add("fw-bold");
  } else {
    const followersLabel = document.createElement("strong");
    followersLabel.innerText = `${followingUsersArray.length} follower${
      followingUsersArray.length !== 1 ? "s" : ""
    }: `;
    followersNode.appendChild(followersLabel);

    // Container for followers' links
    const followersList = document.createElement("span");

    // Fetch and display each follower's name
    Promise.all(followingUsersArray.map(getName)).then((userNames) => {
      userNames.forEach((userName, index) => {
        const userLink = document.createElement("a");
        userLink.href = "#";
        userLink.innerText = userName;
        userLink.classList.add("user-link");
        userLink.setAttribute("user-id", followingUsersArray[index]);

        followersList.appendChild(userLink);

        if (index < userNames.length - 2) {
          followersList.append(document.createTextNode(", "));
        } else if (index === userNames.length - 2) {
          followersList.append(document.createTextNode(", and "));
        }
      });
    });

    followersNode.appendChild(followersList);
  }
};

const getName = (userId) =>
  apiCall(`user?userId=${userId}`, "GET", {}).then((data) => data.name);

const showPage = (pageName) => {
  const pages = document.querySelectorAll(".page");
  for (const page of pages) {
    page.classList.add("hide");
  }
  document.getElementById(`page-${pageName}`).classList.remove("hide");
  if (pageName === "feed") {
    jobIndex = 0;
    loadFeed(jobIndex);
  }
  if (pageName !== "login" && pageName != "register") {
    const myProfileContainers = document.querySelectorAll(
      ".my-profile-container"
    );
    myProfileContainers.forEach((container) => {
      container.setAttribute("user-id", loggedInUserId);
      container
        .querySelector(".profile-text")
        .setAttribute("user-id", loggedInUserId);
      container.querySelector("i").setAttribute("user-id", loggedInUserId);
    });
  }
};

const clearFeed = () => {
  const feed = document.getElementById("feed-content");
  while (feed.firstChild) {
    feed.removeChild(feed.firstChild);
  }
};

const formatLikes = (likes, newJobItem) => {
  // Convert usernames into anchor tags
  // console.log(jobId);
  let container = newJobItem.querySelector("#job-user-likes");

  // Join the usernames with commas and "and"
  if (likes.length === 0) {
    container.innerText = "No likes yet";
  }

  let strongText = document.createElement("strong");
  strongText.innerText = "Liked by: ";
  container.appendChild(strongText);

  likes.forEach((likeObject, index) => {
    const link = document.createElement("a");
    link.innerText = likeObject.userName;
    link.setAttribute("href", "#");
    link.setAttribute("user-id", likeObject.userId);
    link.classList.add("user-link");

    container.appendChild(link);

    if (index < likes.length - 2) {
      container.append(document.createTextNode(", "));
    } else if (index === likes.length - 2) {
      container.append(document.createTextNode(", and "));
    }
  });
};

const formatComments = (comments, newJobItem) => {
  let commentContainer = newJobItem.querySelector("#job-user-comments");
  comments.forEach((commentObject, index) => {
    let commentDiv = document.createElement("div");
    let commentUser = document.createElement("a");
    commentUser.innerText = commentObject.userName;
    commentUser.setAttribute("href", "#");
    commentUser.setAttribute("user-id", commentObject.userId);
    commentUser.classList.add("user-link");
    let comment = document.createElement("p");
    comment.innerText = commentObject.comment;
    commentDiv.appendChild(commentUser);
    commentDiv.appendChild(comment);
    commentContainer.appendChild(commentDiv);
  });
};

const pageButtonRender = (currjobIndex) => {
  currjobIndex = parseInt(currjobIndex);
  if (currjobIndex === 0) {
    document.getElementById("page-prev").classList.add("disabled");
  } else {
    document.getElementById("page-prev").classList.remove("disabled");
  }
  let nextPageJobIndex = currjobIndex + 5;
  apiCall(`job/feed?start=${nextPageJobIndex}`, "GET", {}).then((data) => {
    if (data.length === 0) {
      document.getElementById("page-next").classList.add("disabled");
    } else {
      document.getElementById("page-next").classList.remove("disabled");
    }
  });
};

const loadFeed = (currjobIndex) => {
  clearFeed();

  apiCall(`job/feed?start=${currjobIndex}`, "GET", {}).then((data) => {
    console.log("jobdata", data);
    pageButtonRender(currjobIndex);
    const jobList = document.getElementById("feed-content");

    const jobPromises = data.map((job) => {
      return apiCall(`user?userId=${job.creatorId}`, "GET", {}).then((data) => {
        // Get name
        const creatorName = data.name;

        let newJobItem = createJob(job, creatorName);
        jobList.appendChild(newJobItem);
      });
    });

    // Wait for all API calls to complete
    Promise.all(jobPromises).then(() => {
      // This will now run only after all jobs are loaded
      profileEventListeners();
    });
  });
};

const getJobDate = (createdAt) => {
  const jobDate = new Date(Date.parse(createdAt));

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
