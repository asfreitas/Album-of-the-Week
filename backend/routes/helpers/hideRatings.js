// Leaves out what others thought of an album or movie, until the user has chosen to see it.
// The album and movie of the week never have an average, that's only for earlier ones.
// Everything with ratings has to go through this before it's sent.
function hideRatings({ revealedBy, ...item }, user) {
    const own = item.ratings.filter(rating => rating.user._id === user._id);
    const hiddenRatings = revealedBy.includes(user._id) ? 0 : item.ratings.length - own.length;

    const isWeekly = item.isAlbumOfTheWeek || item.isMovieOfTheWeek;

    if (hiddenRatings === 0) {
        return { ...item, averageRating: isWeekly ? null : item.averageRating, hiddenRatings };
    }
    // the average would give the other ratings away
    return { ...item, ratings: own, averageRating: null, hiddenRatings };
}

module.exports = hideRatings;
