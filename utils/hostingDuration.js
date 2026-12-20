function getEarliestListingDate(ownerListings) {
  if (!Array.isArray(ownerListings) || ownerListings.length === 0) {
    return null;
  }

  let earliest = null;
  for (const item of ownerListings) {
    let candidate = null;
    if (item && item.createdAt) {
      const d = new Date(item.createdAt);
      if (!Number.isNaN(d.getTime())) {
        candidate = d;
      }
    } else if (item && item._id && typeof item._id.getTimestamp === "function") {
      const d = item._id.getTimestamp();
      if (d && !Number.isNaN(d.getTime())) {
        candidate = d;
      }
    }

    if (candidate && (!earliest || candidate < earliest)) {
      earliest = candidate;
    }
  }

  return earliest;
}

function formatHostingDuration(startDateInput, nowInput = new Date()) {
  if (!startDateInput) return null;

  const startDate = new Date(startDateInput);
  const now = new Date(nowInput);

  if (Number.isNaN(startDate.getTime()) || Number.isNaN(now.getTime())) {
    return null;
  }

  const diffMs = now.getTime() - startDate.getTime();
  if (diffMs < 0) {
    return "Just started hosting";
  }

  const MS_PER_DAY = 24 * 60 * 60 * 1000;
  const diffDays = Math.floor(diffMs / MS_PER_DAY);

  if (diffDays < 7) {
    return "Just started hosting";
  }

  let totalMonths =
    (now.getFullYear() - startDate.getFullYear()) * 12 +
    (now.getMonth() - startDate.getMonth());
  if (now.getDate() < startDate.getDate()) {
    totalMonths -= 1;
  }

  if (totalMonths < 1) {
    const weeks = Math.floor(diffDays / 7);
    return `${weeks} ${weeks === 1 ? "week" : "weeks"} hosting`;
  }

  if (totalMonths < 12) {
    return `${totalMonths} ${totalMonths === 1 ? "month" : "months"} hosting`;
  }

  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;
  const yearPart = `${years} ${years === 1 ? "year" : "years"}`;

  if (months === 0) {
    return `${yearPart} hosting`;
  }

  const monthPart = `${months} ${months === 1 ? "month" : "months"}`;
  return `${yearPart}, ${monthPart} hosting`;
}

module.exports = {
  getEarliestListingDate,
  formatHostingDuration,
};
