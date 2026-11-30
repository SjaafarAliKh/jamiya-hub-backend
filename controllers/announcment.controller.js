
const Announcement = require('../models/Announcement');
const Jamiya = require('../models/Jamiya');
const Membership = require('../models/Membership');
async function createAnnouncement(req, res) {
    try {
        const { title, body } = req.body;
        const { jamiyaId } = req.params;

        const jamiya = await Jamiya.findById(jamiyaId);

        if (!jamiya) {
            return res.status(404).json({
                message: 'Jamiya not found.'
            });
        }

        if (jamiya.organizer.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                message: 'Only the organizer can create announcements.'
            });
        }

        const announcement = await Announcement.create({
            title,
            body,
            jamiya: jamiyaId,
            author: req.user._id
        });

        return res.status(201).json(announcement);

    } catch (error) {
        return res.status(500).json({
            message: 'Internal Server Error'
        });
    }
}
   const getAnnouncement = async (req, res) => {
    try {
        const { jamiyaId } = req.params;
        const announcements = await Announcement.find({
            jamiya: jamiyaId
        });

        return res.status(200).json(announcements);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

const updateAnnouncment = async (req, res) => {
    try {
        const { jamiyaId, announcementId } = req.params;
        const { title, body } = req.body;

        const jamiya = await Jamiya.findById(jamiyaId);
        if (!jamiya) {
            return res.status(404).json({ message: 'jamiya not found' });
        }

        if (jamiya.organizer.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'Not authorized' });
        }

        const announcement = await Announcement.findOne({
            _id: announcementId,
            jamiya: jamiyaId
        });
        if (!announcement) {
            return res.status(404).json({ message: 'announcement not found' });
        }

        announcement.title = title || announcement.title;
        announcement.body = body || announcement.body;
        await announcement.save();

        return res.status(200).json(announcement);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

const deleteAnnouncment = async (req , res) =>{
    try {
     const {jamiyaId , announcmentId} = req.params ;
     const jamiya = await Jamiya.findById(jamiyaId) ;
     if (!jamiya){
        return res.status(404).json({message:'jamiya not found'})
     }
     if (jamiya.organizer.toString() !== req.user._id.toString()) {
            return res.status(403).json({ message: 'Not authorized' });
        }
        
    console.log({
            _id: announcmentId,
            jamiya: jamiyaId
        })
        const announcement = await Announcement.findOne({
            _id: announcmentId,
            jamiya: jamiyaId
        });
        if (!announcement) {
            return res.status(404).json({ message: 'announcement not found' });
        }
           await announcement.deleteOne();
        return res.status(200).json({
            message: 'Announcement deleted successfully'
        });
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};

module.exports = {
    createAnnouncement ,
    getAnnouncement , 
    updateAnnouncment , 
    deleteAnnouncment
};
 

