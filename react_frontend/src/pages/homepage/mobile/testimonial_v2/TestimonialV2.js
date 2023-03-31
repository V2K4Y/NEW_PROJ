import './TestimonialV2.css';
import { Component, createRef } from 'react'
import Card from 'react-bootstrap/Card';
import Carousel from 'react-bootstrap/Carousel';

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const images = importAll(require.context('./assets', false, /\.(png|jpe?g|svg)$/));

class TestimonialV2 extends Component {
    constructor(props) {
        super(props)
        this.state = {
            carousel_height: null
        }
        this.ref_carousal = createRef();

        this.SCROLLER_TESTIMONIAL_V2 = [
            {
                image: images[props.image_1].default,
                content: props.content_1,
            },
            {
                image: images[props.image_2].default,
                content: props.content_2,
            },
            {
                image: images[props.image_3].default,
                content: props.content_3,
            },
            {
                image: images[props.image_4].default,
                content: props.content_4,
            },
            {
                image: images[props.image_5].default,
                content: props.content_5,
            },
            {
                image: images[props.image_6].default,
                content: props.content_6,
            },
            {
                image: images[props.image_7].default,
                content: props.content_7,
            },
            {
                image: images[props.image_8].default,
                content: props.content_8,
            },
            {
                image: images[props.image_9].default,
                content: props.content_9,
            },
            {
                image: images[props.image_10].default,
                content: props.content_10,
            },
            {
                image: images[props.image_11].default,
                content: props.content_11,
            },
            {
                image: images[props.image_12].default,
                content: props.content_12,
            }
        ]

        this.TESTIMONIAL_V2_DESCRIPTION = [
            {
                img: images['tst_v2_desc_1.png'].default,
                text_1: "3 Lakhs+ / Month",
                text_2: "Earning",
            },
            {
                img: images['tst_v2_desc_2.png'].default,
                text_1: "20K+ Students",
                text_2: "Monthly Enrollment",
            },
            {
                img: images['tst_v2_desc_3.png'].default,
                text_1: "24X7",
                text_2: "Support Available",
            },
            {
                img: images['tst_v2_desc_4.png'].default,
                text_1: "30+ Minutes",
                text_2: "To be Online-Ready",
            }
        ]
    }

    componentDidMount() {
        let carousel_heights = [];
        this.ref_carousal.current.element.firstChild.childNodes.forEach((node) => {
            // We are set temporarily visibility hidden which hide the element but contain space
            node.style.cssText = "display: block; visibility: hidden";
            carousel_heights.push(node.offsetHeight);
            node.style.removeProperty('display'); node.style.removeProperty('visibility');
        });
        this.setState({ carousel_height: Math.max(...carousel_heights) });
    }

    render() {
        return (
            <div className="row">
                <div className="col-12">
                    <div className="row">
                        <p className="col-12 testimonial_v2_heading">
                            <span style={{ color: "#000000" }}>Here's What</span>
                            <span style={{ color: "#F0512C" }}>  Our Customers Say</span>
                        </p>
                    </div>
                    <div className="row">
                        {this.TESTIMONIAL_V2_DESCRIPTION.map((testimonial_v2_desc, index) => {
                            return (
                                    <div className="col-6 gx-0" key={index} style={{ paddingBottom: '2%' }}>
                                        {/* .gx-* classes can be used to control the horizontal gutter widths.The .container or .container-fluid parent may need to be adjusted if larger gutters are used too to avoid unwanted overflow.*/}
                                        <Card className="tst_v2_card">
                                            <div className="tst_v2_card_img_container"><img className="tst_v2_card_img" loading="lazy" alt="testimonial_v2" src={testimonial_v2_desc.img}></img></div>
                                            <div className="tst_v2_card_content_text_1">{testimonial_v2_desc.text_1}</div>
                                            <div className="tst_v2_card_content_text_2">{testimonial_v2_desc.text_2}</div>
                                        </Card>
                                    </div>
                            );
                        })}
                    </div>
                    <div className="row">
                        {/*.gx-* classes can be used to control the horizontal gutter widths. The .container or .container-fluid parent may need to be adjusted if larger gutters are used too to avoid unwanted overflow.*/}
                        <div className='col-12 gx-0'>
                            <Carousel indicators={false} interval={3000} ref={this.ref_carousal} style={this.state.carousel_height ? { height: `${this.state.carousel_height}px` } : null}>
                                {this.SCROLLER_TESTIMONIAL_V2.map((scroller_testimonial_v2, index) => {
                                    return (
                                        <Carousel.Item key={index}>
                                            <div className='row'>
                                                <div className='col-12 d-block ml-auto mr-auto'>
                                                    <img className="scroller_testimonial_v2_img" src={scroller_testimonial_v2.image} alt="testimonial_img" />
                                                    <p className='scroller_testimonial_v2_text'>{scroller_testimonial_v2.content}</p>
                                                </div>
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

TestimonialV2.defaultProps = {
    image_1: "testimonials_v2_1.png",
    content_1: "We’ve now transitioned from offline to digital teaching by using Gibbon, a White Label solution from EduGorilla. Gibbon offers multiple features like seamless live classes & video recording which helped us scale up our education system.",
    image_2: "testimonials_v2_2.png",
    content_2: "I am very happy with Gibbon. For months, I have been looking for ways to start my educational brand but wasn’t able to start but with Gibbon’s Plug & Play solution, we launched our brand in a few hours. I was able to create video courses, conduct LIVE classes and much more with Gibbon on the go.",
    image_3: "testimonials_v2_3.png",
    content_3: "I've transformed my offline teaching fully into digital mode using Gibbon’s Plug & Play Solution. For me, it’s an amazing platform that caters all needs from top notch content to technical support. It has increased my earnings tremendously.",
    image_4: "testimonials_v2_4.png",
    content_4: "I heard about Gibbon from my family relative, he was scaling his brand globally & onboarding with Gibbon was one of the best suggestions. It's so easy to use and I don't have to worry about anything else. The content is always high quality and the customer service is impeccable.",
    image_5: "testimonials_v2_5.png",
    content_5: "The content they generate is always top notch, their technology is the best in the market, and their 24/7 support never leaves me hanging. I am so glad that I found Gibbon because it has made my life so much easier.",
    image_6: "testimonials_v2_6.png",
    content_6: "Gibbon’s PLUG & PLAY solution with its multiple features like white label books, live classes, and live proctoring exams helps our business be promoted well in the online space. Our business’ profit increased by 4X.",
    image_7: "testimonials_v2_7.png",
    content_7: "I am a business owner and Gibbon has helped me grow my business tremendously. I love how easy it is to use and the features that it offers. The white label books, live classes, and live proctoring exams are just some of the features that have helped my business to grow.",
    image_8: "testimonials_v2_8.png",
    content_8: "Gibbon has been a lifesaver for my career. With the multiple features like study notes, live classes, and live proctoring exams Gibbon has helped me promote my teaching skills. I am so glad I found Gibbon offering full security & robust technology. It has increased my earnings tremendously.",
    image_9: "testimonials_v2_9.png",
    content_9: "Gibbon’s Plug & Play solution is best in the market in terms of content, technology, and of course 24/7 support. EduGorilla is helping our business to grow online at a faster rate via their state of art features like AI & ML.",
    image_10: "testimonials_v2_10.png",
    content_10: "It offers us all the features that are required for setting up any online educational platform, and with more than 4 million high-quality questions. Regular current affairs updates, interactive live class feature and E-library is a plus point of this.",
    image_11: "testimonials_v2_11.png",
    content_11: "I love Gibbon. The way it seamlessly integrates with my school's attendance system is just brilliant. It also has a great, modern interface and the cost-effectiveness is just unbeatable. I have been using it for about a year now and I can't imagine ever going back to paper attendance sheets again!",
    image_12: "testimonials_v2_12.png",
    content_12: "Gibbon is fantastic which has all qualities essential for Online Educational Platforms covering more than 4 million high grade questions of all government examinations. Regular current affairs updates, interactive live class feature and E-library is a plus point of this.",
}

export default TestimonialV2
