// Leaves out what others thought of an album or movie, until the user has chosen to see it.
// Everything with ratings has to go through this before it's sent.
function hideRatings({ revealedBy, ...item }, user) {
    const own = item.ratings.filter(rating => rating.user._id === user._id);
    const hiddenRatings = revealedBy.includes(user._id) ? 0 : item.ratings.length - own.length;

    if (hiddenRatings === 0) {
        return { ...item, hiddenRatings };
    }
    // the average would give the other ratings away
    return { ...item, ratings: own, averageRating: null, hiddenRatings };
}

module.exports = hideRatings;
