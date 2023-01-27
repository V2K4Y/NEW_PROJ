import Carousel from 'react-bootstrap/Carousel'
import GibbonLine from '../../homepage/mobile/GibbonLine';
import './CoachingEducators.css'

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const images = importAll(require.context('../../../assets', false, /\.(png|jpe?g|svg)$/));

function CoachingEducators() {
    return (
        <div id="educators" className="row">
            <div className='laptop_background_img'></div>
            <div className="col-12">
                <div className='row'>
                    <div className='col-12'>
                        <p className="coaching_educators_heading"> Designed <span style={{ color: "#F0512C" }}>for ALL</span></p>
                        <div style={{ marginBottom: '3%' }}>
                            <GibbonLine />
                        </div>
                    </div>
                </div>
                <div className='row'>
                    <div className='col-12 gx-0'>
                        <Carousel indicators={true} interval={3000}>
                            <Carousel.Item>
                                <div className="educators_img">
                                    <img className="d-block w-100 carousel_img" loading="lazy" src={images['creator_laptop.png'].default} alt="creator" />
                                </div>
                                <div className="educators_content_container">
                                    <p className="coaching_educators_card_heading1">Creators</p>
                                    <p className="coaching_educators_card_heading2">Take your creator <br></br>skills to the next-level and <br></br>establish your own digital identity in the Global market.<br></br></p>
                                </div>
                            </Carousel.Item>
                            <Carousel.Item>
                                <div className="educators_img">
                                    <img className="d-block w-100 carousel_img" loading="lazy" src={images['educators_laptop.png'].default} alt="educator" />
                                </div>
                                <div className="educators_content_container">
                                    <p className="coaching_educators_card_heading1">Educators</p>
                                    <p className="coaching_educators_card_heading2"> Improve your students'<br></br> cognitive abilities and thus <br></br> their  success rate using<br></br>our E-Learning material.</p>
                                </div>
                            </Carousel.Item>
                            <Carousel.Item>
                                <div className="educators_img">
                                    <img className="d-block w-100 carousel_img" loading="lazy" src={images['institute_laptop.png'].default} alt="institute" />
                                </div>
                                <div className="educators_content_container">
                                    <p className="coaching_educators_card_heading1">Institutes</p>
                                    <p className="coaching_educators_card_heading2">Take your Brand to the next-level & revolutionize the education sector. Don't let your Institute fall behind in terms of E-Learning.</p>
                                </div>
                            </Carousel.Item>
                            <Carousel.Item>
                                <div className="educators_img">
                                    <img className="d-block w-100 carousel_img" loading="lazy" src={images['school_laptop.png'].default} alt="school" />
                                </div>
                                <div className="educators_content_container">
                                    <p className="coaching_educators_card_heading1">Schools</p>
                                    <p className="coaching_educators_card_heading2">Automate your school <br></br>operations to exponentially<br></br> increase your admissions, and <br></br>free up your staff's time.</p>
                                </div>
                            </Carousel.Item>
                        </Carousel>
                    </div>
                </div>
            </div>
        </div>
    )
}

export default CoachingEducators