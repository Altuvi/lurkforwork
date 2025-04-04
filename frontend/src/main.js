import { BACKEND_PORT } from "./config.js";
// A helper you may want to use when uploading new images to the server.
import { fileToDataUrl } from "./helpers.js";

let token = localStorage.getItem("lurkforwork_token");
let jobIndex = 0;
const popupModal = new bootstrap.Modal(document.getElementById("popup"));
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
    document.getElementById("popupLabel").innerText = "Register Error";
    document.querySelector(".modal-body").innerText = "Passwords do not match";
    popupModal.show();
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
      document.getElementById("popupLabel").innerText = "Register Error";
      document.querySelector(".modal-body").innerText = data.error;
      popupModal.show();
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
      localStorage.setItem("lurkforwork_userId", data.userId);
      loggedInUserId = localStorage.getItem("lurkforwork_userId");

      showPage("feed");
    },
    // Login failed, show popup
    (data) => {
      document.getElementById("popupLabel").innerText = "Login Error";
      document.querySelector(".modal-body").innerText = data.error;
      popupModal.show();
    }
  );
});

Array.from(document.getElementsByClassName("logout")).forEach(
  (logoutButton) => {
    logoutButton.addEventListener("click", () => {
      localStorage.removeItem("lurkforwork_token");
      localStorage.removeItem("lurkforwork_userId");
      token = "";
      loggedInUserId = "";
      // clearEventListeners();
      showPage("login");
    });
  }
);

const handleLikeJob = (job, isLiked) => {
  const turnOn = !isLiked;

  // trigger a api request (PUT /job/like)
  apiCall("job/like", "PUT", {
    id: job.id,
    turnon: turnOn,
  }).then(
    () => {
      if (turnOn === true) {
        showToast("✅ Liked job!");
      } else {
        showToast("✅ Unliked job!");
      }
      showPage("feed");
    },
    (data) => {
      console.log(data.error);
    }
  );
};

// // Like button for feed page
// document.getElementById("feed-content").addEventListener("click", (e) => {
//   likeJobButton(e);
// });

// // Like button for profile page
// document.getElementById("page-profile").addEventListener("click", (e) => {
//   likeJobButton(e);
// });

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

const updateProfile = (userId) => {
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
    userImage.src = data.image;

    // Update followers section (Ensuring it's cleared before appending)
    const followersContainer = userBio.querySelector("#profile-user-followers");
    while (followersContainer.firstChild)
      followersContainer.removeChild(followersContainer.firstChild);
    formatFollowers(followersContainer, data.usersWhoWatchMeUserIds);

    // Update job section
    loadJobs(data);

    // Remove existing Edit Profile button if it exists
    const existingEditButton = document.getElementById("button-edit-profile");
    if (existingEditButton) existingEditButton.remove();

    // Remove existing Watch User button if it exists
    const existingWatchButton = document.getElementById("btn-watch-user");
    if (existingWatchButton) existingWatchButton.remove();

    // Check if profile is loggedInUser's profile
    if (userId === loggedInUserId) {
      // Create Edit Profile button element
      const editProfileButton = document.createElement("button");
      editProfileButton.id = "button-edit-profile";
      editProfileButton.innerText = "Edit Profile";
      editProfileButton.classList.add("btn", "btn-primary");
      userBio.appendChild(editProfileButton);

      editProfileButton.addEventListener("click", () => {
        openEditProfileModal(data.name, data.email);
      });
    }

    // Handle watch events on other users' profiles
    if (userId !== loggedInUserId) {
      // Create Watch User button element
      const watchButton = document.createElement("button");
      watchButton.id = "btn-watch-user";
      watchButton.classList.add("btn", "btn-primary");

      // If logged-in user is not in other users' followers list set innerText to watch

      if (!data.usersWhoWatchMeUserIds.includes(parseInt(loggedInUserId))) {
        watchButton.innerText = "Watch";
      } else {
        watchButton.innerText = "Unwatch";
      }
      userBio.append(watchButton);

      // Event listener for watch/unwatch button
      watchUserListener(data.email);
    }

    // Show profile page
    showPage("profile");
  });
};

document.getElementById("btn-back-to-feed").addEventListener("click", () => {
  showPage("feed");
});

const profileEventListeners = () => {
  document.body.addEventListener("click", (e) => {
    if (e.target.classList.contains("user-link")) {
      e.preventDefault();
      const userId = e.target.getAttribute("user-id");
      console.log(userId);

      // Add here
      updateProfile(userId);
    }
  });
};

const watchUserListener = (email) => {
  const watchButton = document.getElementById("btn-watch-user");
  let turnOn = true;
  watchButton.addEventListener("click", () => {
    if (watchButton.innerText === "Watch") {
      watchButton.innerText = "Unwatch";
      sendWatchUpdate(email, turnOn);
    } else {
      watchButton.innerText = "Watch";
      turnOn = false;
      sendWatchUpdate(email, turnOn);
    }
  });
};

const sendWatchUpdate = (email, turnOn) => {
  apiCall("user/watch", "PUT", { email: email, turnon: turnOn })
    .then(() => {
      console.log("Watch/Unwatched successfully");
    })
    .catch((data) => {
      console.log("Failed watch: ", data.error);
    });
};

const openEditProfileModal = (currName, currEmail) => {
  //  Create modal
  let ePModalElement = document
    .getElementById("modal-edit-profile")
    .cloneNode(true);
  let ePModal = new bootstrap.Modal(ePModalElement);

  ePModalElement.querySelector("#edit-name").value = currName;
  ePModalElement.querySelector("#edit-email").value = currEmail;

  ePModal.show();
  updateProfileListenser(currEmail, ePModalElement);
};

const updateProfileListenser = (currEmail, ePModalElement) => {
  ePModalElement
    .querySelector("#btn-save-changes")
    .addEventListener("click", (e) => {
      e.preventDefault();

      // Collect form data
      const name = ePModalElement.querySelector("#edit-name").value;
      const email = ePModalElement.querySelector("#edit-email").value;
      const password = ePModalElement.querySelector("#edit-password").value;
      const image = ePModalElement.querySelector("#edit-image").files[0];

      // Create json object to be parsed
      const formData = {};
      formData["name"] = name;

      // Only add to json if email is changed
      if (email !== currEmail) formData["email"] = email;
      // Only send if changed
      if (password) formData["password"] = password;
      if (image) {
        fileToDataUrl(image).then((dataUrl) => {
          formData["image"] = dataUrl;

          // Send API request after image is processed
          sendUserUpdate(formData).then(() => {
            updateProfile(loggedInUserId);
          });
        });
      } else {
        // If no image, then send immediately
        sendUserUpdate(formData).then(() => {
          updateProfile(loggedInUserId);
        });
      }
    });
};

const sendUserUpdate = (formData) => {
  return apiCall("user", "PUT", formData)
    .then(() => {
      let ePSuccessModal = document.getElementById("popup").cloneNode(true);
      ePSuccessModal.querySelector("#popupLabel").innerText =
        "Profile updated successfully!";
      const modalEP = new bootstrap.Modal(ePSuccessModal);
      modalEP.show();
    })
    .catch((data) => {
      let ePFailModal = document.getElementById("popup").cloneNode(true);
      ePFailModal.querySelector("#popupLabel").innerText =
        "Error updating profile";
      ePFailModal.querySelector(".modal-body").innerText = data.error;
      const modalEP = new bootstrap.Modal(ePFailModal);
      modalEP.show();
    });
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

  const jobImage = newJobItem.querySelector("#job-image");
  jobImage.setAttribute("src", job.image);
  jobImage.setAttribute("alt", `${creatorName} logo`);

  // Handle like button display
  const likeBtnElement = newJobItem.querySelector("#btn-like");
  const thumbsUpElement = likeBtnElement.querySelector("#icon-thumbs-up");
  const thumbsDownElement = likeBtnElement.querySelector("#icon-thumbs-down");

  // Check if loggedInUser in job.likes
  const isLiked = job.likes.some(
    (like) => like.userId === parseInt(loggedInUserId)
  );
  if (isLiked) {
    likeBtnElement.innerText = "Unlike";
    thumbsUpElement.classList.add("hide");
    thumbsDownElement.classList.remove("hide");
  } else {
    likeBtnElement.innerText = "Like";
    thumbsUpElement.classList.remove("hide");
    thumbsDownElement.classList.add("hide");
  }

  // Add event listener to like button
  likeBtnElement.addEventListener("click", () => handleLikeJob(job, isLiked));

  // Create add comment button to each job item
  const addCommentBtn = document.createElement("button");
  addCommentBtn.id = "btn-add-comment";
  addCommentBtn.innerText = "Add comment";
  addCommentBtn.classList.add("btn", "btn-primary");
  newJobItem.appendChild(addCommentBtn);
  addCommentBtn.addEventListener("click", () => handleAddComment(job));

  // If job is created by logged-in user, create update button
  if (job.creatorId === parseInt(loggedInUserId)) {
    const actionContainer = document.createElement("div");
    actionContainer.classList.add(
      "job-actions",
      "d-flex",
      "justify-content-end",
      "mt-3",
      "gap-2"
    );

    // Create Update button
    const updateButton = document.createElement("button");
    updateButton.innerText = "Update";
    updateButton.setAttribute("job-id", job.id);
    updateButton.classList.add(
      "btn",
      "btn-warning",
      "btn-sm",
      // "me-2",
      "btn-update"
    );
    updateButton.addEventListener("click", () => handleUpdateJob(job));
    updateButton.removeEventListener("click", () => handleUpdateJob(job));

    // Create Delete button
    const deleteButton = document.createElement("button");
    deleteButton.innerText = "Delete";
    deleteButton.setAttribute("job-id", job.id);
    deleteButton.classList.add("btn", "btn-danger", "btn-sm", "btn-delete");
    deleteButton.addEventListener("click", () => handleDeleteJob(job));

    // Append buttons
    actionContainer.appendChild(updateButton);
    actionContainer.appendChild(deleteButton);
    newJobItem.appendChild(actionContainer);
  }

  // Make new job item visible
  newJobItem.style.display = "block";

  return newJobItem;
};

const handleAddComment = (job) => {
  const commentModalElement = document
    .getElementById("modal-comment")
    .cloneNode(true);
  const commentModal = new bootstrap.Modal(commentModalElement);
  commentModal.show();

  const postCommentBtn = commentModalElement.querySelector("#btn-post-comment");

  // Add event listener for post comment button on modal
  postCommentBtn.addEventListener("click", () =>
    postComment(job, commentModalElement)
  );
};

const postComment = (job, commentModalElement) => {
  const commentText = commentModalElement
    .querySelector("#comment-text")
    .value.trim();

  if (!commentText) {
    showToast("❌ Comment cannot be empty.");
    return;
  }

  apiCall("job/comment", "POST", { id: job.id, comment: commentText })
    .then(() => {
      showToast("✅ Comment posted successfully!");
      showPage("feed");
    })
    .catch((data) => {
      console.log("Comment Error: ", data.error);
      showToast("❌ Failed to post comment. Please try again.");
    });
};

const handleUpdateJob = (job) => {
  const updateBtn = document.querySelector(".btn-update");

  const jobId = updateBtn.getAttribute("job-id");

  const updateJobItem = document.getElementById("modal-job").cloneNode(true);

  updateJobItem.querySelector("#job-label").innerText = "Edit Job";
  updateJobItem.querySelector("#btn-job-submit").innerText = "Update Job";

  // Pre-populate fields
  updateJobItem.querySelector("#cj-title").value = job.title;
  updateJobItem.querySelector("#cj-start-date").value = new Date(
    job.start
  ).toLocaleDateString("en-AU");
  updateJobItem.querySelector("#cj-description").value = job.description;

  const editJobModal = new bootstrap.Modal(updateJobItem);
  editJobModal.show();

  // Event listener for update button
  updateJobItem
    .querySelector("#btn-job-submit")
    .addEventListener("click", () => {
      const updatedTitle = updateJobItem.querySelector("#cj-title").value;
      const updatedStartDateInput =
        updateJobItem.querySelector("#cj-start-date").value;
      const updatedDescription =
        updateJobItem.querySelector("#cj-description").value;
      const updatedImage = updateJobItem.querySelector("#cj-image").files[0];

      // Validate input
      if (!updatedTitle || !updatedStartDateInput || !updatedDescription) {
        showToast("❌ Please fill in all required fields.");
        return;
      }

      // Convert DD/MM/YYYY to a Date object
      const dateParts = updatedStartDateInput.split("/");
      if (dateParts.length !== 3) {
        showToast("❌ Invalid date format. Please use DD/MM/YYYY.");
        return;
      }
      const [day, month, year] = dateParts.map(Number);
      const updatedStartDate = new Date(year, month - 1, day);

      // Ensure start date is after posting date
      const postingDate = new Date(job.createdAt);
      console.log(postingDate);
      if (updatedStartDate <= postingDate) {
        showToast("❌ Start date must be after posting date.");
        return;
      }

      // Convert to full date-time string (ISO format)
      const fullDateTimeString = updatedStartDate.toISOString();

      const updateJobData = {
        id: parseInt(jobId),
        title: updatedTitle,
        start: fullDateTimeString,
        description: updatedDescription,
      };

      if (updatedImage) {
        fileToDataUrl(updatedImage).then((imageUrl) => {
          updateJobData.image = imageUrl;

          // Send API request
          updateJob(updateJobData);
        });
      } else {
        updateJob(updateJobData);
      }
    });
};

const updateJob = (jobData) => {
  apiCall("job", "PUT", jobData)
    .then((data) => {
      showToast("✅ Job updated successfully!");
      showPage("feed"); // Reload feed
    })
    .catch((data) => {
      console.log(data);
      console.error("Job Update Error:", data.error);
      showToast("❌ Failed to update job. Please try again.");
    });
};

const handleDeleteJob = (job) => {
  // if (!confirm(`Are you sure you want to delete ${job.title} job?`)) return;
  let deleteModalElement = document.getElementById("popup").cloneNode(true);
  deleteModalElement.querySelector("#popupLabel").innerText = "Delete Job";
  deleteModalElement.querySelector(
    ".modal-body"
  ).innerText = `Are you sure you want to delete ${job.title} job?`;

  const deleteBtn = document.createElement("button");
  deleteBtn.innerText = "Delete";
  deleteBtn.id = "btn-delete-job-modal";
  deleteBtn.setAttribute("data-bs-dismiss", "modal");
  deleteBtn.classList.add("btn", "btn-danger");
  deleteModalElement.querySelector(".modal-footer").appendChild(deleteBtn);

  const deleteModal = new bootstrap.Modal(deleteModalElement);
  deleteModal.show();

  deleteModalElement
    .querySelector("#btn-delete-job-modal")
    .addEventListener("click", () => {
      apiCall("job", "DELETE", { id: job.id })
        .then(() => {
          showToast("✅ Job deleted successfully!");
          showPage("feed");
        })
        .catch((data) => {
          console.error("Job Update Error:", data.error);
          showToast("❌ Failed to delete job.");
        });
    });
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
    const logoutBtn = document.getElementById("btn-logout");
    logoutBtn.setAttribute("logout-from", pageName);
  }
  if (pageName === "feed") {
    jobIndex = 0;
    loadFeed(jobIndex);
  }
};

const showUserProfile = (pageName, userId) => {
  const pages = document.querySelectorAll(".page");
  for (const page of pages) {
    page.classList.add("hide");
  }
  document.getElementById(`page-${pageName}`).classList.remove("hide");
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
        // addUserLinkEventListeners();
      });
    });

    // Wait for all API calls to complete
    Promise.all(jobPromises).then(() => {
      // This will now run only after all jobs are loaded
      profileEventListeners();
      watchBtnListener();
      createJobListener();

      // handleUpdateJob();
      // handleDeleteJob();
    });
  });
};

const createJobListener = () => {
  document
    .getElementById("btn-create-job")
    .addEventListener("click", handleCreateJobClick);
};

const handleCreateJobClick = () => {
  // Create Modal to create job
  const jobModalElement = document.getElementById("modal-job").cloneNode(true);
  const jobModal = new bootstrap.Modal(jobModalElement);
  jobModal.show();

  updateCreateJobListener(jobModalElement);
};

const updateCreateJobListener = (jobModalElement) => {
  jobModalElement
    .querySelector("#btn-job-submit")
    .addEventListener("click", () => {
      const title = jobModalElement.querySelector("#cj-title").value;
      const startDateInput =
        jobModalElement.querySelector("#cj-start-date").value;
      const description =
        jobModalElement.querySelector("#cj-description").value;
      const image = jobModalElement.querySelector("#cj-image").files[0];

      // Validate inputs
      if (!title || !startDateInput || !description) {
        showToast("❌ Please fill in all required fields.");
        return;
      }

      // Convert DD/MM/YYYY to a Date object
      const dateParts = startDateInput.split("/");
      if (dateParts.length !== 3) {
        showToast("❌ Invalid date format. Please use DD/MM/YYYY.");
        return;
      }
      const [day, month, year] = dateParts.map(Number);
      const startDate = new Date(year, month - 1, day);

      // Ensure start date is in future
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (startDate <= today) {
        showToast("❌ Start date must be in the future.");
        return;
      }

      // Convert to full date-time string (ISO format)
      const fullDateTimeString = startDate.toISOString();

      // Put data in json object
      const jobData = {
        title: title,
        start: fullDateTimeString,
        description: description,
      };

      if (!image) {
        showToast("❌ No image attached. Please try again.");
      } else {
        fileToDataUrl(image).then((imageUrl) => {
          jobData.image = imageUrl;
          postJob(jobData);
        });
      }
    });
};

const postJob = (jobData) => {
  apiCall("job", "POST", jobData)
    .then(() => {
      showToast("✅ Job posted successfully!");

      // Reset form
      document.getElementById("form-job").reset();
      // bootstrap.Modal.getInstance(document.getElementById("modal-job")).hide();

      // Load feed again
      showPage("feed");
    })
    .catch((error) => {
      console.error("Job Posting Error:", error);
      showToast("❌ Failed to post job. Please try again.");
    });
};

const watchBtnListener = () => {
  document
    .getElementById("btn-feed-watch")
    .addEventListener("click", handleWatchUserBtnClick);
};

const handleWatchUserBtnClick = () => {
  const watchModalElement = document
    .getElementById("modal-watch-user")
    .cloneNode(true);
  const watchModal = new bootstrap.Modal(watchModalElement);
  watchModal.show();

  updateWatchUserListener(watchModalElement);
};

const showToast = (message) => {
  const toastElement = document.getElementById("liveToast");
  const toastBody = toastElement.querySelector(".toast-body");
  toastBody.innerText = message;

  const toast = new bootstrap.Toast(toastElement);
  toast.show();
};

const updateWatchUserListener = (watchModalElement) => {
  watchModalElement
    .querySelector("#btn-watch-user-submit")
    .addEventListener("click", () => {
      const watchUserEmail = watchModalElement.querySelector(
        "#input-watch-user-email"
      ).value;

      apiCall("user/watch", "PUT", {
        email: watchUserEmail,
        turnon: true,
      })
        .then(() => {
          showToast("✅ Successfully added user to watch list!");
          showPage("feed");
        })
        .catch((data) => {
          console.log("Watch User Error:", data.error);
          showToast("❌ Failed to watch user. Please try again.");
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
