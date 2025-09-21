import { useState } from 'react';
import styles from './VideoListImages.module.css';
import lock from '../../../assests/lock.svg';
import img_loader from '../../../general_components/loader/iPhone_loading.gif';

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const images = importAll(require.context('./assets', false, /\.(gif|jpe?g|svg)$/));
export const VideoListImages = ({ vc_cookie_value, video_thumbnail, show_play_button }) => {

    const [show_loader_video_thumbnail, setShowLoaderVideoThumbnail] = useState(true);

    return (
        <>
            <img className={styles.video_thumbnail_loader} loading='lazy' src={img_loader} alt='img-loader' style={{ display: show_loader_video_thumbnail ? 'block' : 'none', width: '1.7em' }}></img>
            <img className={styles.video_list_card_img} loading='lazy' src={video_thumbnail.replace("www.dropbox.com", "dl.dropbox.com")} alt='thumbnail-img' onLoad={() => { setShowLoaderVideoThumbnail(false) }}></img>
            {(vc_cookie_value !== undefined) && (vc_cookie_value[1] === 100)
                ? <img className={styles.reload_video_img} loading='lazy' src={images['reload.svg']} alt='reload-video' style={{ display: show_loader_video_thumbnail ? 'none' : 'block' }}></img>
                : <img className={styles.video_play_lock_img} loading='lazy' src={show_play_button ? images['play.svg'] : lock } alt='play-lock-img' style={{ display: show_loader_video_thumbnail ? 'none' : 'block' }}></img>
            }
        </>
    )
}

export default VideoListImages;