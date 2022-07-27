import { Component } from 'react';
import { Carousel } from 'react-bootstrap';
import styles from './OfferBanner.module.css';
import { BASE_URL } from '../../Constant';
export class OfferBanner extends Component {

    openFunctionality() {
        alert("package based functionality yet to be implemented")
    }
    
    render() {
        return (
            <div className="row">
                <div className="col-12">
                    <Carousel indicators={false} interval={3000} controls={false}>
                        {this.props.offer_banner_data.map((data, index) => {
                            return (
                                <Carousel.Item key="{data}">
                                    <div className={styles.offer_banner_img_container} onClick={() => this.openFunctionality()}>
                                        <img className={styles.offer_banner_img} src={`${BASE_URL}${JSON.parse(data[0]).image_urls[1]}`} alt="offer_banner" />
                                    </div>
                                </Carousel.Item>
                            );
                        })}
                    </Carousel>
                </div>
            </div>
        )
    }
}

export default OfferBanner