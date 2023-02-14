import { Component } from 'react'
import './DesktopFeaturedIn.css'
import Carousel from 'react-bootstrap/Carousel'
import DesktopLine from '../../homepage/desktop/DesktopLine';

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const images = importAll(require.context('../../../assets', false, /\.(png|jpe?g|svg)$/));

class DesktopFeaturedIn extends Component {
    constructor(props) {
        super(props)
        this.Desktop_FeaturedIn_Images = [
            [
                images['featured_in_1.png'].default,
                images['featured_in_2.png'].default,
                images['featured_in_3.png'].default,
                images['featured_in_4.png'].default
            ],
            [
                images['featured_in_5.png'].default,
                images['featured_in_6.png'].default,
                images['featured_in_7.png'].default,
                images['featured_in_8.png'].default
            ],
            [
                images['featured_in_9.png'].default,
                images['featured_in_10.png'].default,
                images['featured_in_11.png'].default,
                images['featured_in_12.png'].default
            ]
        ]
    }

    render(){
        return (
            <div className="row desktop_main_container desktop_featured_in_container">
                <div className=" col-12">
                    <div className='row'>
                        <div className='col-12'>
                            <div className="desktop_featured_in_heading">
                                As Seen On
                            <div style={{ marginTop: '1%' }}>
                                <DesktopLine />
                            </div>
                            </div>
                        </div>
                    </div>
                    <div className='row'>
                        <div className="col-12" style={{ paddingTop: '1%', paddingBottom: '5%',paddingLeft:'3%' }}>
                            <Carousel indicators={false} interval={3000} pause={false}>
                                {this.Desktop_FeaturedIn_Images.map((featured_in, index) => {
                                    return (
                                        <Carousel.Item key={index}>
                                            <div className="d-flex justify-content-between">
                                                {
                                                    featured_in.map((images, index2) => {
                                                        return (
                                                            <img key={index2} loading="lazy" src={images} alt="featured_in" style={{ width:'20%', height:'auto', marginRight:'2.8%' }} />
                                                        )
                                                    })
                                                }
                                            </div>
                                        </Carousel.Item>
                                    );
                                })}
                            </Carousel>
                        </div>
                    </div>
                </div>
            </div>
        )
    }
}

export default DesktopFeaturedIn