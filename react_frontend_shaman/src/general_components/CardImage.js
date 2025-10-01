import { useState } from 'react';
import img_loader from '../general_components/loader/iPhone_loading.gif';
import styles from './CardImage.module.css'
import default_img from '../assests/default_exam.png';

const CardImages = (props) => {
    const [show_loader_img, setShowLoaderImg] = useState(true);

    return (
        <div className='w-100 position-relative h-100'>
            <img className={`${styles.card_img_loader}`} src={img_loader} alt='' style={{ display: show_loader_img ? 'block' : 'none' }} loading='lazy'></img>
            <div className={styles.img_container}>
                <img className={` ${styles.main_image_img}`} src={props.image_src} alt='' onLoad={() => { setShowLoaderImg(false) }} onError={(e) => { e.target.src = default_img; }} loading='lazy' style={{ borderRadius: '10px', maxWidth: '100%' }}></img>
                <img className={` ${styles.bleed_blur_img}`} src={props.image_src} alt='' onLoad={() => { setShowLoaderImg(false) }} onError={(e) => { e.target.src = default_img; }} loading='lazy' style={{ borderRadius: '10px', maxWidth: '100%' }}></img>
            </div>
        </div>
    )
}

export default CardImages