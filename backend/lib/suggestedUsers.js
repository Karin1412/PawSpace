// Compute only whether the viewer has sent a request; never expose the
// complete followRequests array or private account details to suggestions.
export function suggestedUsersPipeline(viewer) {
  return [
    {
      $match: {
        _id: { $nin: [viewer._id, ...(viewer.following || [])] },
        role: "user",
        locked: { $ne: true },
      },
    },
    { $sample: { size: 4 } },
    {
      $project: {
        username: 1,
        fullName: 1,
        profileImg: 1,
        requestPending: {
          $in: [viewer._id, { $ifNull: ["$followRequests", []] }],
        },
      },
    },
  ];
}
