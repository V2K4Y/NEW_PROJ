import { Button } from 'react-bootstrap';
import LoaderImg from '../loader/iPhone_loading.gif';
import styles from './Loader.module.css';
import { useEffect, useState } from 'react';

const loader_text_style = (transition_ms) => ({
    opacity: '1',
    transition: `opacity ${transition_ms}ms`
});

export function Loader({ loader_text = null, hideLoaderAndCancelButton = null }) {
    // We are not updating "loader_text" in DOM directly. Rather we are doing it indirectly through "loader_internal_text".
    // Having this architecture allows to detect the change of value of "loader_text" so that we can do fade-in-out animations.
    const [loader_internal_text, updateLoaderText] = useState(null);

    // Below constants are exclusive defined for showning animations when "loader_text" changes. In case the "transition_ms" value of 800 is getting changed,
    // please update codes in other places as well like "cart_page.js" which assume multiples of 800 to craft certain user experience.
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

    return (
        <div className={styles.loading}>
            <img className={styles.loading_img} src={LoaderImg} alt="loader_img" />
            {/* The importance of wiriting logic using "loader_text" and not just relying on "loader_internal_text" is to show animation for initial case when "loader_text" is supplied for first time */}
            {(loader_text || loader_internal_text) ? <div className={`text-muted ${add_loader_text_hide_class ? styles.loader_text_hide : ''}`} style={loader_text_style(transition_ms)}>{loader_internal_text}</div> : null}
            {hideLoaderAndCancelButton !== null
                ? <Button variant="danger" onClick={() => hideLoaderAndCancelButton()} style={{ marginTop: '1em' }}>Cancel Transaction</Button>
                : null
            }
        </div>
    )
}