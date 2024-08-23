import { getInternalBroadcastChannel, isIosMwebOpened } from '../../Constant';
import LoaderImg from '../loader/iPhone_loading.gif';
import mweb_loader_img from '../loader/iOS_mweb_loading.gif';
import styles from './Loader.module.css';
import { useEffect, useState } from 'react';
import { GLOBAL_LOADER_READY } from '../../Constant';

const loader_text_style = (transition_ms) => ({
    opacity: '1',
    transition: `opacity ${transition_ms}ms`
});

export default function GlobalLoader({ loader_text = null }) {
    const [global_loader_counter, updateGlobalLoaderCounter] = useState(0);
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
                // Increasing the counter when api call starts.
                updateGlobalLoaderCounter((loader_counter) => loader_counter + 1);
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

    return (
        global_loader_counter > 0
            ? <div className={`${styles.loading} ${isIosMwebOpened() ? styles.mweb_styles : ''}`} style={{ zIndex: '100000' }}>
                <img src={isIosMwebOpened ? mweb_loader_img : LoaderImg} style={{ width: isIosMwebOpened() ? '37.5px' : '27px' }} alt="loader_img" />
                {/* The importance of wiriting logic using "loader_text" and not just relying on "loader_internal_text" is to show animation for initial case when "loader_text" is supplied for first time */}
                {(loader_text || loader_internal_text) ? <div className={`text-muted ${add_loader_text_hide_class ? styles.loader_text_hide : ''}`} style={loader_text_style(transition_ms)}>{loader_internal_text}</div> : null}
            </div>
            : null
    )
}