import { getInternalBroadcastChannel, isIosMwebOpened } from '../../Constant';
import LoaderImg from '../loader/iPhone_loading.gif';
import mweb_loader_img from '../loader/iOS_mweb_loading.gif';
import styles from './Loader.module.css';
import { useEffect, useState } from 'react';
import { GLOBAL_LOADER_READY } from '../../Constant';
import DashboardShimmerLoader from './DashboardShimmerLoader';
import CourseListShimmerLoader from './CourseListShimmerLoader';
import AddMoreScreen2ShimmerLoader from './CourseListShimmerLoader';
import CoiShimmerLoader from './CourseListShimmerLoader';
import AddMoreExamShimmerLoader from './AddMoreExamShimmerLoader';
import HomepageShimmerLoader from './HomepageShimmerLoader';
import CurrentAffairsShimmerLoader from './CourseListShimmerLoader';
import { Loader } from './Loader';
import DailyNewsShimmerLoader from './DailyNewsShimmerLoader';

const loader_text_style = (transition_ms) => ({
    opacity: '1',
    transition: `opacity ${transition_ms}ms`
});

let need_to_update_shimmer_key = true;

export default function GlobalLoader({ loader_text = null }) {
    const [global_loader_counter, updateGlobalLoaderCounter] = useState(null);
    const [shimmer_key, setShimmerKey] = useState(null);
    // We are not updating "loader_text" in DOM directly. Rather we are doing it indirectly through "loader_internal_text".
    // Having this architecture allows to detect the change of value of "loader_text" so that we can do fade-in-out animations.
    const [loader_internal_text, updateLoaderText] = useState(null);

    // Below constants are exclusive defined for showning animations when "loader_text" changes. In case the "transition_ms" value of 800 is getting changed,
    const transition_ms = 800;
    const [add_loader_text_hide_class, updateLoaderTextHideClass] = useState(false);

    // We are using "useEffect" to detect when the prop "loader_text" changes, so that the updated text can be shown with a transition animation.
    useEffect(() => {
        updateLoaderTextHideClass(true);
        setTimeout(() => {
            updateLoaderText(loader_text);
            updateLoaderTextHideClass(false);
        }, transition_ms);
    }, [loader_text]);

    // To update the loader counter state.
    useEffect(() => {
        const bd_case_channel = getInternalBroadcastChannel();
        bd_case_channel.onmessage = e => {
            if (e.data.if_action === 'increment_global_loader_counter') {
                // Increasing the counter when api call starts and update shimmer key
                updateGlobalLoaderCounter((loader_counter) => loader_counter + 1);
                // The shimmer key will be set only during the first API call when this action is triggered. Even if multiple API calls are made subsequently, the shimmer key will only be updated during the first call to prevent displaying multiple shimmer UIs simultaneously.
                if (need_to_update_shimmer_key) {
                    need_to_update_shimmer_key = false;
                    setShimmerKey(e.data.if_data);
                }
            } else if (e.data.if_action === 'decrement_global_loader_counter') {
                /* 
                    1. Decreasing the counter when it completes.
                    2. Will hide the loader only when count becomes 0. This will ensure that loader is getting hide only when all api call get completes for the current screen.
                    3. Delay of 0.3 seconds is given- 
                        (i) to ensure that the loader remains visible between successive API calls preventing it from disappearing if one api call completes before another begins
                        (ii) to prevent the cases when sometimes api call completes before modal comes on the top of the stack.
                        (iii) to make the same architecture as Swift loader.
                */
                setTimeout(() => {
                    updateGlobalLoaderCounter((loader_counter) => loader_counter - 1);
                }, 300);
            }
        }
        // Setting GLOBAL_LOADER_READY.active = true to ensure that global loader is rendered now.
        // This is necessary as there are cases in which we are not receiving the 'increment' event message because at that time this component was not rendered but we received 'decrement' event message which makes the counter counts negative. So this is done to make sure that we receive both events equally.
        GLOBAL_LOADER_READY.active = true;
    }, []);

    useEffect(() => {
        // The value of 'need_to_update_shimmer_key' will be reset when the loader counter reaches 0, indicating that all API calls for a particular action have been completed, and the shimmer key needs to be updated after this.
        if (global_loader_counter === 0) {
            need_to_update_shimmer_key = true;
        }
    }, [global_loader_counter]);

    return (
        global_loader_counter > 0
            ? ((loader_text || loader_internal_text) 
                ? (<div className={`${styles.global_loader_style} ${styles.loading} ${isIosMwebOpened() ? styles.mweb_styles : ''}`} style={{ zIndex: '100000' }}>
                    <div className={`text-muted ${add_loader_text_hide_class ? styles.loader_text_hide : ''}`} style={loader_text_style(transition_ms)}>
                        <img src={isIosMwebOpened ? mweb_loader_img : LoaderImg} style={{ width: isIosMwebOpened() ? '37.5px' : '27px' }} alt="loader_img" />
                        {loader_internal_text}
                    </div>
                </div>)
                : (<div className={styles.global_loader_style} style={{ zIndex: '100000' }}>
                    {shimmer_key !== null
                        ? ({
                            0: <DashboardShimmerLoader />,
                            1: <CourseListShimmerLoader show_hide_banner={true}/>,
                            2: <CoiShimmerLoader show_hide_banner={false} is_curved_header={true} is_coi_screen={true}/>,
                            3: <AddMoreExamShimmerLoader />,
                            4: <AddMoreScreen2ShimmerLoader show_hide_banner={false} is_curved_header={true} is_add_more_screen2 = {true} is_bottom_nav={false}/>,
                            5: <HomepageShimmerLoader />, 
                            6: <Loader />,
                            7: <CurrentAffairsShimmerLoader show_hide_banner={false} is_curved_header={true} is_coi_screen={true} is_bottom_nav={false} is_current_affairs={true}/>,
                            8: <DailyNewsShimmerLoader />
                        }[shimmer_key])
                        : null
                    }
                </div>))
            : null
    )
}