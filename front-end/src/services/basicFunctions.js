import api from './api'

export async function uploadFiles(files) {
  if (!localStorage.getItem("token")) return;

  const formData = new FormData();
  files.forEach((file) => formData.append("files", file));

  const res = await api.post("/permit/upload", formData);
  return res.data;
}

export function timeAgo(iso) {
  const seconds = Math.floor((Date.now() - new Date(iso)) / 1000)

  if (seconds < 5) return "just now"

  const units = [
    ["y", 31536000],
    ["mo", 2592000],
    ["d", 86400],
    ["h", 3600],
    ["m", 60],
    ["s", 1],
  ]

  for (const [label, size] of units) {
    if (seconds >= size) return `${Math.floor(seconds / size)}${label} ago`
  }
}