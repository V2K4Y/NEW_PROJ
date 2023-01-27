import { Component } from 'react'
import './FeaturedIn.css'
import GibbonLine from '../../homepage/mobile/GibbonLine'
import Carousel from 'react-bootstrap/Carousel'

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}
const images = importAll(require.context('../../../assets', false, /\.(png|jpe?g|svg)$/));
class FeaturedIn extends Component {
    constructor(props) {
        super(props)
        this.FLAGS = [
            [
                images['featured_in_1.png'].default,
                images['featured_in_2.png'].default,
                images['featured_in_3.png'].default
            ],
            [
                images['featured_in_4.png'].default,
                images['featured_in_5.png'].default,
                images['featured_in_6.png'].default
            ],
            [
                images['featured_in_7.png'].default,
                images['featured_in_8.png'].default,
                images['featured_in_9.png'].default
            ],
            [
                images['featured_in_10.png'].default,
                images['featured_in_11.png'].default,
                images['featured_in_12.png'].default
            ]

        ]
    }

    render() {
        return (
            <div className="row featured_in_container">
                <div className=" col-12">
                    <div className='row'>
                        <div className='col-12'>
                            <p className="featured_in_heading">As Seen On</p>
                            <div style={{ marginBottom: '2%' }}>
                                <GibbonLine />
                            </div>
                        </div>
                    </div>
                    <div className='row'>
                        <div className="col-12 gx-0" style={{ paddingTop: '2%', paddingBottom: '8%' }}>
                            <Carousel indicators={false} interval={3000}>
                                {this.FLAGS.map((featured_in, index) => {
                                    return (
                                        <Carousel.Item key={index}>
                                            <div className="d-flex justify-content-between" style={{ paddingLeft: '3%', paddingRight: '3%' }}>
                                                {
                                                    featured_in.map((images, index2) => {
                                                        return (
                                                            <img key={index2} loading="lazy" src={images} alt="featured_in" style={{width:'31%'}} />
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

export default FeaturedIn