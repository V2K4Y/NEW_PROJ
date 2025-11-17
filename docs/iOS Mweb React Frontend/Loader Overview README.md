# OVERVIEW

We are using two type of Loader in our Project.

## GlobalLoader.js

1. This is the global loader component which gets mounted as soon as the `L2Page.js` get mounted. Maintains high z-index (100,000) to ensure the loader appears above other UI elements.
2. It serves as a global loading indicator or shimmer effect to inform users that the app is fetching data or performing operations, ensuring a smooth and responsive user experience. 
3. The component is designed to handle multiple concurrent API calls,
4. It shows a spinning GIF (`LoaderImg` or `mweb_loader_img`) when loading text is provided.
5. Renders shimmer loaders (e.g., `CourseListShimmerLoader`) for specific screens when no text is provided. Specifically for screens that have more content or contains cards.
6. Uses a counter (`global_loader_counter`) to track active API calls, incremented/decremented via broadcast channel messages. When an API call starts, it receives the message to increment the count and when it completes, it receives the message to decrement it via `updateLoaderCounterState` defined in `Constant.js`.
7. Delays hiding the loader by 300ms to prevent flickering between successive API calls.
8. Selects the appropriate shimmer loader based on a shimmer_key (0–6), corresponding to different screens like the dashboard, course list, or homepage.
9. Ensures only one shimmer loader is shown per loading session by controlling `need_to_update_shimmer_key`.
10. If global_loader_counter <= 0, renders null, hiding the loader.


## Loader.js

1. This is the local loader that we call in each component.
2. This is basically used in case when we need loader but there is no API call involved e.g. in case of iframes. 
3. As in iframe, we send request to Angular to open a particular screen, till the time it not gets loaded, we need to show the loader.
3. Also, in case when there is loader dependency between Swift and React. When loader hiding decision depends on Swift, we use local loader.


# CONCLUSION

`GlobalLoader.js` is used when there is pure API call involved.
`Loader.js` is used when there is loader dependency with Swift or Angular.









