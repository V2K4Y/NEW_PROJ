import React from 'react'
import { Carousel } from 'react-bootstrap';
import { BASE_URL } from '../../../Constant';

export default function VideoCourseBanner(props) {
    return (
        <div className="row">
            <div className="col-12">
                <Carousel indicators={true} interval={3000} controls={false}>
                    {props.video_banner_data.map((data, idx_banner) => {
                        return (
                            <Carousel.Item key={`offer_img${idx_banner}`} onClick={() => props.videoBannerClickHandler(data[0], data[1])}>
                                <div style={{ display: data[2] ? 'block' : 'none' }} >
                                    <img src={`${BASE_URL}${data[2]}`} style={{ width: '100%', marginBottom: '4%', height: '27vh' }} alt="video banner img" />
                                </div>
                            </Carousel.Item>
                        );
                    })}
                </Carousel>
            </div>
        </div>
    )
}
