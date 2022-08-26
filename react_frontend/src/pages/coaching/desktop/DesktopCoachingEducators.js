import Carousel from 'react-bootstrap/Carousel'
import './DesktopCoachingEducators.css'

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const images = importAll(require.context('../../../assets', false, /\.(jpg|jpe?g|svg)$/));

function DesktopCoachingEducators() {
    return (
        <div id="educators" className="row desktop_main_container" style={{ marginBottom: "-4em" }}>
            <div className="col-12">
                <p className="desktop_coaching_educators_heading">Designed for Educators <span style={{ color: "#020202" }}>of All Levels</span></p>
                <Carousel indicators={false} interval={3000}  pause={false}>
                    <Carousel.Item>
                        <div className="row" >
                            <div className="col-6 educators_carousel">
                                <p className="desktop_coaching_educators_card_heading1">Teacher</p>
                                <p className="desktop_coaching_educators_card_heading2">You can improve your students' cognitive abilities and thus their success rate using our E-Learning material. </p>
                            </div>
                            <div className="col-6 educators_carousel">
                                <img
                                    className="d-block w-100 carousel_img"
                                    src={images['teacher_laptop.jpg'].default}
                                    alt="teacher"
                                    loading="lazy"
                                />
                            </div>
                        </div>
                    </Carousel.Item>
                    <Carousel.Item>
                        <div className="row">
                            <div className="col-6 educators_carousel">
                                <p className="desktop_coaching_educators_card_heading1">Administrator</p>
                                <p className="desktop_coaching_educators_card_heading2"> Whether a Coaching or a School, automate your operations to exponentially increase your admissions , and free up your staff's time..</p>
                            </div>
                            <div className="col-6 educators_carousel">
                                <img
                                    className="d-block w-100 carousel_img"
                                    src={images['admin_laptop.jpg'].default}
                                    alt="administrator"
                                    loading="lazy"
                                />
                            </div>
                        </div>
                    </Carousel.Item>
                    <Carousel.Item>
                        <div className="row">
                            <div className="col-6 educators_carousel">
                                <p className="desktop_coaching_educators_card_heading1">Principal</p>
                                <p className="desktop_coaching_educators_card_heading2">Using our E-Learning material, you can improve your students' cognitive abilities while also increasing the productivity of your teachers.</p>
                            </div>
                            <div className="col-6 educators_carousel">
                                <img
                                    className="d-block w-100 carousel_img"
                                    src={images['principal_laptop.jpg'].default}
                                    alt="principal"
                                    loading="lazy"
                                />
                            </div>
                        </div>
                    </Carousel.Item>
                    <Carousel.Item>
                        <div className="row">
                            <div className="col-6 educators_carousel">
                                <p className="desktop_coaching_educators_card_heading1">Manager</p>
                                <p className="desktop_coaching_educators_card_heading2">Take your Brand to the next-level & revolutionize the education sector. Don't let your Institute fall behind in terms of E-Learning..</p>
                            </div>
                            <div className="col-6 educators_carousel">
                                <img
                                    className="d-block w-100 carousel_img"
                                    src={images['manager_laptop.jpg'].default}
                                    alt="manager"
                                    loading="lazy"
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








