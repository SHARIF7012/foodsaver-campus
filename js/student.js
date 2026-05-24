document.addEventListener("DOMContentLoaded", async () => {
  const studentPage = document.querySelector("[data-student-dashboard]");
  if (!studentPage) return;

  const profile = await requireRole("student");
  if (!profile) return;

  const welcome = document.querySelector("[data-student-name]");
  if (welcome) welcome.textContent = profile.full_name;
});
