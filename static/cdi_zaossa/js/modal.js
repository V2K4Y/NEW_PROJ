const open = document.getElementById("open_modal");
const modal_container = document.getElementById("modal_container");
const close = document.getElementById("close_modal");

open.addEventListener("click", () => {
  modal_container.classList.add("show");
});

close.addEventListener("click", () => {
  modal_container.classList.remove("show");
});
