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
            <div className='w-100' style={{ position: 'relative', height: '35px' }}>
                <img className={`${styles.card_img_loader} ${styles.card_img}`} src={img_loader} alt='img-loader' style={{ display: this.state.show_loader_img ? 'block' : 'none' }}></img>
                <img className={styles.card_img} src={this.props.image_src} alt='thumbnail-img' onLoad={() => { this.setState({ show_loader_img: false }) }}></img>
            </div>
        )
    }
}