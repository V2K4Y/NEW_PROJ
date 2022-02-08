import React from 'react'
import Carousel from 'react-bootstrap/Carousel'
import './DesktopCoachingEducators.css'

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const images = importAll(require.context('../../../assets', false, /\.(png|jpe?g|svg)$/));

function DesktopCoachingEducators() {
    return (
        <div id="educators">
            <div className="desktop_main_container" style={{ marginBottom: "-4em" }}>
                <p className="desktop_coaching_educators_heading">Made For Educators <span style={{ color: "#020202" }}>At All Level</span></p>
                <Carousel>
                    <Carousel.Item>
                        <div className="row" >
                            <div className="col-md-6 col-xl-6" style={{ padding: "6em" }}>
                                <p className="desktop_coaching_educators_card_heading1">Teacher</p>
                                <p className="desktop_coaching_educators_card_heading2">Enhance your Student’s Cognitive Abilities through our E-learning material and increase the productivity of your Teachers.</p>
                            </div>
                            <div className="col-md-6 col-xl-6" style={{ padding: "6em" }}>
                                <img
                                    className="d-block w-100 carousel_img"
                                    src={images['teacher_laptop.png'].default}
                                    alt="First slide"
                                />
                            </div>
                        </div>
                    </Carousel.Item>
                    <Carousel.Item>
                        <div className="row">
                            <div className="col-md-6 col-xl-6" style={{ padding: "6em" }}>
                                <p className="desktop_coaching_educators_card_heading1">Administrator</p>
                                <p className="desktop_coaching_educators_card_heading2">Whether a Coaching or a School, our Online Classes can exponentially increase your admissions.</p>
                            </div>
                            <div className="col-md-6 col-xl-6" style={{ padding: "6em" }}>
                                <img
                                    className="d-block w-100 carousel_img"
                                    src={images['admin_laptop.png'].default}
                                    alt="First slide"
                                />
                            </div>
                        </div>
                    </Carousel.Item>
                    <Carousel.Item>
                        <div className="row">
                            <div className="col-md-6 col-xl-6" style={{ padding: "6em" }}>
                                <p className="desktop_coaching_educators_card_heading1">Principal</p>
                                <p className="desktop_coaching_educators_card_heading2">Enhance your Student’s Cognitive Abilities through our E-learning material and increase the productivity of your Teachers.</p>
                            </div>
                            <div className="col-md-6 col-xl-6" style={{ padding: "6em" }}>
                                <img
                                    className="d-block w-100 carousel_img"
                                    src={images['principal_laptop.png'].default}
                                    alt="First slide"
                                />
                            </div>
                        </div>
                    </Carousel.Item>
                    <Carousel.Item>
                        <div className="row">
                            <div className="col-md-6 col-xl-6" style={{ padding: "6em" }}>
                                <p className="desktop_coaching_educators_card_heading1">Manager</p>
                                <p className="desktop_coaching_educators_card_heading2">Take your brand name to the next level and transform education. Don’t let your institute miss out on E-learning.</p>
                            </div>
                            <div className="col-md-6 col-xl-6" style={{ padding: "6em" }}>
                                <img
                                    className="d-block w-100 carousel_img"
                                    src={images['manager_laptop.png'].default}
                                    alt="First slide"
                                />
                            </div>
                        </div>
                    </Carousel.Item>
                </Carousel>
            </div>
        </div>
    )
}

export default DesktopCoachingEducators








