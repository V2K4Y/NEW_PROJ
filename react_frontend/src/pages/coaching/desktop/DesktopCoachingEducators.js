import Carousel from 'react-bootstrap/Carousel'
import DesktopLine from '../../homepage/desktop/DesktopLine';
import './DesktopCoachingEducators.css'

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const images = importAll(require.context('../../../assets', false, /\.(png|jpe?g|svg)$/));

function DesktopCoachingEducators() {

    const design_for_all = [
        {
            image: images['creator_laptop.png'].default,
            heading: 'Creators',
            sub_heading: `Take your creator skills to the next-level and establish your own digital identity in the Global market.`
        },
        {
            image: images['educators_laptop.png'].default,
            heading: 'Educators',
            sub_heading: `Improve your students' cognitive abilities and increase their success rate using our E-Learning material.`
        },
        {
            image: images['institute_laptop.png'].default,
            heading: 'Institutes',
            sub_heading: `Take your Brand to the next-level & revolutionize the education sector. Don't let your Institute fall behind in terms of E-Learning.`
        },
        {
            image: images['school_laptop.png'].default,
            heading: 'Schools',
            sub_heading: `Automate your school operations to exponentially increase your admissions, and free up your staff's time.`
        }
    ]

    return (
        <div id="desktop_educators" className="row desktop_main_container" style={window.location.pathname === '/ppc' ? { marginTop: '1%' } : {}}>
            <div className="col-12">
                <div className="desktop_coaching_educators_heading">Designed for <span style={{ color: "#F0512C" }}>ALL</span>
                    <div style={{ marginTop: '1%' }}>
                        <DesktopLine />
                    </div>
                </div>
                <Carousel indicators={false} interval={3000} pause={false}>
                    {
                        design_for_all.map((design_element, index) => {
                            return (
                                <Carousel.Item key={index}>
                                    <div className="row">
                                        <div className="col-6 carousel_text_container">
                                            <p className="desktop_coaching_educators_card_heading1">{design_element.heading}</p>
                                            <p className="desktop_coaching_educators_card_heading2">{design_element.sub_heading}</p>
                                        </div>
                                        <div className="col-6 carousel_img_container">
                                            <img className="d-block w-100 carousel_img" src={design_element.image} loading="lazy" alt="design_for_all_images"/>
                                        </div>
                                    </div>
                                </Carousel.Item>
                            )
                        })
                    }
                </Carousel>
            </div>
        </div>
    )
}

export default DesktopCoachingEducators