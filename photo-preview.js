const photoInput = document.getElementById("photo");
const photoPreview = document.getElementById("photo-preview");
const photoForm = photoInput.form;

const removePhotoButton = document.createElement("button");
removePhotoButton.type = "button";
removePhotoButton.textContent = "Remove photo";
removePhotoButton.hidden = true;

photoForm.append(removePhotoButton);

let previewUrl = "";

function clearPreview() {
  photoPreview.hidden = true;
  photoPreview.removeAttribute("src");
  photoInput.setCustomValidity("");
  removePhotoButton.hidden = true;

  if (previewUrl) {
    URL.revokeObjectURL(previewUrl);
    previewUrl = "";
  }
}

photoInput.addEventListener("change", function () {
  clearPreview();

  const file = photoInput.files[0];
  if (!file) return;

  removePhotoButton.hidden = false;

  if (file.size > 500_000) {
    photoInput.setCustomValidity("Please choose a photo of 500 KB or less.");
    photoInput.reportValidity();
    return;
  }

  previewUrl = URL.createObjectURL(file);
  photoPreview.src = previewUrl;
  photoPreview.hidden = false;
});

removePhotoButton.addEventListener("click", function () {
  photoInput.value = "";
  clearPreview();
  photoInput.focus();
});

photoForm.addEventListener("reset", clearPreview);