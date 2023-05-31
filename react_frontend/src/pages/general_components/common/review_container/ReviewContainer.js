import { Component } from 'react'
import styles from './ReviewContainer.module.css'

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const images = importAll(require.context('./assets/', false, /\.(png|jpe?g|gif|svg)$/));

class ReviewContainer extends Component {
    constructor(props) {
        super(props)
        this.width = window.innerWidth;
        this.state = {
            toggle_ppc_form_modal_get_started: false
        }
    }

    render() {
        const is_mobile = this.width <= 992;
        return (
            <>
                {
                    is_mobile ?
                        <div className={styles.review_container_mob}>
                            <img src={images['partners_img.png'].default} alt='partners_img' loading='lazy' style={{ width: '80%' }} />
                            <div className={styles.homepage_review_mob}>
                                <img src={images['star-animation.gif'].default} alt='star_animation' loading='lazy' style={{ width: '43%' }} />
                                <span className={styles.review_txt} style={{ fontSize: '3.5vw' }}>4.8 from 2000+ Reviews</span>
                            </div>
                        </div>
                        :
                        <div className={styles.desktop_review_container}>
                            <img src={images['partners_img.png'].default} alt='partners_img' loading='lazy' style={window.location.pathname === '/ppc' ? { width: '42%' } : { width: '100%' }} />
                            <div className={styles.ppc_desktop_book_demo_review}>
                                <img src={images['star-animation.gif'].default} alt='start_animation' loading='lazy' style={window.location.pathname === '/ppc' ? { width: '25%' } : { width: '45%' }} />
                                <span className={styles.review_txt} style={{ fontSize: '.9vw' }}>4.8 from 2000+ Reviews</span>
                            </div>
                        </div>
                }
            </>

        )
    }
}
export default ReviewContainer