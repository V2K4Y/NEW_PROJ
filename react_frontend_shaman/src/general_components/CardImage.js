import { Component } from 'react';
import img_loader from '../general_components/loader/iPhone_loading.gif';
import styles from './CardImage.module.css'

export default class CardImages extends Component {
    constructor(props) {
        super(props);

        this.state = {
            show_loader_img: true
        };
    }

    render() {
        return (
            <div className='w-100 position-relative h-100'>
                <img className={`${styles.card_img_loader}`} src={img_loader} alt='' style={{ display: this.state.show_loader_img ? 'block' : 'none' }} loading='lazy'></img>
                <div className={styles.img_container}>
                    <img className={` ${styles.main_image_img}`} src={this.props.image_src} alt='' onLoad={() => { this.setState({ show_loader_img: false }) }} loading='lazy' style={{ borderRadius: '10px', maxWidth: '100%' }}></img>
                    <img className={` ${styles.bleed_blur_img}`} src={this.props.image_src} alt='' onLoad={() => { this.setState({ show_loader_img: false }) }} loading='lazy' style={{ borderRadius: '10px', maxWidth: '100%' }}></img>
                </div>
            </div>
        )
    }
}